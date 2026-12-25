# Phase 8: Typed Command Refusal - Research

**Researched:** 2026-12-19 at `8e188c6b` (branch `features/runtime-gaps`, clean tree)
**Domain:** Pi 1.9.1's `input` pipeline and custom messages; the typed start points of Phases 5, 6, and 7 as built; the plugin name table and the alias menu; the cucumber harness
**Confidence:** HIGH for the Pi mechanics and the code as built (each read this session). MEDIUM for the value rule outside the probe's table and for the model's view of a refusal posted during a run (read in Pi's code, not run).

Path placeholders:

- `<REPO>`: `/home/acolomba/src/pi-claude-marketplace-runtime-gaps`.
- `<EXT>`: `<REPO>/extensions/pi-claude-marketplace`.
- `<PI>`: `<REPO>/node_modules/@earendil-works/pi-coding-agent/dist` (Pi 1.9.1).

Every `[VERIFIED: <EXT>/...]` tag below is a file read at `8e188c6b` this session. Tags on `<PI>` are reads of the installed package this session. One local probe ran: Pi's own `parseFrontmatter` on each value of the probe's table (section Q3). It ran with `scripts/isolated-pi-home.mjs` and touched no Pi home. No outside service was asked anything; the upstream facts come from `08-UPSTREAM-PROBE.md`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review. It reverses D-CF1-09 and D-CF3-02 for the typed call. The maintainer had accepted D-CF1-09 as a deviation on 2026-11-02, before D-RG-01 and FMRUN-07.

#### Upstream evidence

- `08-UPSTREAM-PROBE.md`, Claude Code 2.1.348. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

#### The refusal (D-RG8-01; FMRUN-07)

- The text: `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "<typed name>" skill for you.` It says "skill" for a command too. `<typed name>` is the name as the user typed it, with no slash and no arguments.
- No model turn starts. The text is shown to the user and is in the conversation for the next model call, with the typed line, in the form that Phase 6 builds for a waiting fork. In print mode, Pi shows nothing (Phase 6, R7).
- The refusal comes before everything else: no `!` command runs, no body is filled, no model or effort changes, no fork starts, and no `UserPromptSubmit` or `UserPromptExpansion` hook runs. The hooks bridge registers its `input` handler first, so the planner decides how it learns of the refusal.
- A refused line that is typed while a run is open is refused at once. Claude Code waits for the turn and then refuses.

#### Which starts (D-RG8-02)

- Every typed form that reaches the extension: `/<plugin>:<name>`, `/skill:<plugin>-<name>`, and the bare alias. Input from another extension is not a typed call and is not refused.
- The model's starts never refuse: `run_plugin_command` and the read of a `SKILL.md`.

#### Which values (D-RG8-03)

- No field, or `true`, `yes`, `on`, or `1` in any case: the call runs. Every other value refuses, an empty one too. One reader, for skills and commands.

#### The menu (D-RG8-04)

- The rows that this extension adds (the aliases) leave out a refused skill or command. Pi's own rows stay: a named Pi limit.
- With `disable-model-invocation: true` as well, neither the user nor the model can start it, as in Claude Code, as far as the existing code for the second field goes.

#### Records (D-RG8-05)

- The rows of D-CF1-09, D-CF2-09, and D-CF3-02 get an amendment that names D-RG8-01. The scenarios and the docs that pin the old behavior change.

### Claude's Discretion

08-CONTEXT.md has no section of this name. It leaves one choice to the planner in words: "The hooks bridge registers its `input` handler first, so the planner decides how it learns of the refusal." Every other choice below that the decisions do not fix is marked as a recommendation and listed under "Questionable decisions".

### Deferred Ideas (OUT OF SCOPE)

08-CONTEXT.md has no deferred section. Its phase boundary puts these out of the phase: hiding Pi's own `/skill:` and template rows, which Pi gives no way to do (D-CF1-09, a Pi limit); skills that no plugin owns.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FMRUN-07 | A typed call of a skill or command with `user-invocable: false` is refused with Claude Code's message, and the model can still run it (reopens D-CF3-02 and D-CF1-09). **[decision]** | Q1 (one early `input` handler, registered before the run settings and the hooks bridge, answers `handled`); Q2 (a custom message in the fork's form); Q3 (one domain rule); Q4 (every typed form, the model's paths untouched); Q5 (nothing runs before it); Q7 (the alias menu); Q9 to Q11 (pins, scenarios, records) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

`<REPO>/AGENTS.md` (loaded as CLAUDE.md) and its included files set these rules for this phase:

- **Upstream parity:** Claude Code's behavior is the default; a divergence needs a recorded decision with an ID or a Pi capability gap. Here: Pi's own rows stay (Pi gap), print mode shows nothing (Pi gap).
- **D-RG-02:** no change to Pi and no request to Pi.
- **Output channel (IL-2):** no `process.stdout`/`process.stderr`, no `console.*` except `shared/debug-log.ts`; notices only through `shared/notification-dispatch.ts`. A message through `pi.sendMessage` is Pi's message path, as Phase 6 uses it (`edge/fork-output.ts:13-14`).
- **NFR-2:** no throw or rejection leaves a Pi handler.
- **Behavioral tests:** a change to user-visible behavior ships with a cucumber scenario that fails without the change.
- **Quality bar (NFR-6):** `npm run check` green: typecheck, ESLint (`--max-warnings 0`), fallow (dead code, boundaries, health with cognitive 15 and cyclomatic 20, dupes with no threshold), Prettier, source/test pairing, unit, integration, cucumber under both profiles, and 100% direct coverage for every pair. A new export with no production consumer fails `fallow dead-code`, so each plan lands an export with its consumer.
- **Conventions:** comments cite durable IDs, never phase or plan numbers; `@typescript-eslint/explicit-module-boundary-types`; no `!` or `as` in `extensions/`; dependency injection over test-only seams.
- **Git:** no commit to `main`; merges, not rebases; commit format of `.agents/skills/committing/SKILL.md`.
- **GSD records:** each plan SUMMARY has `## Threat Flags`; a decision that amends a PROJECT.md constraint adds its ID to the constraint.
- **Fallow:** load the `fallow` skill before deleting an "unused" export or consolidating duplicated code (the fork message helpers below).

## Summary

Pi 1.9.1 runs the `input` handlers of one extension in registration order, and the first handler that answers `handled` ends the chain (`<PI>/core/extensions/runner.js:1215-1248`). Today the extension registers, in this order: the run settings boundary, the hooks bridge's `UserPromptSubmit` dispatch, its `UserPromptExpansion` dispatch, its STOP-07 reset, the autoupdate arm, the skill alias handler, and the command invocation handler (`<EXT>/index.ts:203, 273, 452, 483, 490`). So a refusal that the alias or command handler gives comes after both hooks have run. The smallest change that meets D-RG8-01 is one new `input` handler registered before all of them, right before `registerRunSettingsEarly` (`index.ts:203`). It answers `handled` for a refused line, and Pi then calls no later handler: no hook, no run setting, no `!` command, no model resolve, no fork. The hooks bridge needs no change and learns nothing; it never sees the line.

The handler decides with the plugin name table that the alias handler, the typed-expansion resolver, and the tool limit judge already share (`createPluginNamesCache`, `index.ts:198`). One read pass of the staged files gives every alias and, with one new member, the Pi names of the loaded skills and commands that are not user-invocable. The same member drives the alias menu, so the menu and the refusal always agree. The resolver reuses the token precedence of `orchestrators/typed-expansion.ts`, which already mirrors the two edge handlers. The rule itself is one pure domain function that spells true as Claude Code does.

The refusal is a custom message in the fork's form (`edge/fork-output.ts:54-71`): `/<typed name>` and a blank line, then Claude Code's text, `display: true`, `triggerTurn: false`. Pi shows it, keeps it in the session, and sends it to the next model call as a user-role text. While a run is open, Pi holds it until the end of the current turn (`agent-session.js:2022-2028`, `866-873`), so the run's later model calls see it too: a named difference. Print mode shows nothing, as for the fork.

**Primary recommendation:** register one early `input` handler (`edge/typed-refusal.ts`) before `registerRunSettingsEarly`, decide with a new `notUserInvocable` set of the shared plugin name table and one domain rule, post the refusal as a custom message through a helper generalized out of `edge/fork-output.ts`, filter the alias menu by the same set, and change nothing in the hooks bridge or in the model's start paths.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Run the `input` chain, stop at `handled` | Pi host (`runner.js`, `agent-session.js`) | -- | Pi owns the order and the short-circuit; the extension only registers |
| Decide that a typed line is refused | orchestrators (`typed-expansion.ts`, plugin name table) | domain (`user-invocable.ts`, the rule) | The token precedence and the table already live here; the rule is pure |
| Answer `handled` and post the message | edge (`typed-refusal.ts`) | edge (`fork-output.ts`, shared post and renderer) | Edge owns Pi event wiring and Pi's message path |
| The refusal text | domain | -- | A fixed upstream string with one value, like `forkBackgroundLine` in `domain/fork-plan.ts` |
| Leave refused aliases out of the menu | edge (`skill-aliases.ts`, `aliasProvider`) | orchestrators (the table) | The provider wraps Pi's autocomplete; the table holds the flag |
| The model's starts | edge (`command-tool.ts`, `skill-read.ts`) | orchestrators (`command-invocation.ts`, `skill-invocation.ts`) | Unchanged; they never read `user-invocable` |
| Behavioral proof | cucumber harness (`features/`) | unit pairs (`test/`) | AGENTS.md "Behavioral tests" |

## Standard Stack

No new dependency. Everything is in the repository or in Pi.

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@earendil-works/pi-coding-agent` | 1.9.1 (installed; peer `>=1.9.1`) | `pi.on("input")`, `pi.sendMessage`, `pi.registerMessageRenderer`, `parseFrontmatter` | The host API; `platform/pi-api.ts` re-exports it |
| `@earendil-works/pi-tui` | installed | `Text` for the renderer | `edge/fork-output.ts:18` already uses it |
| `yaml` (through Pi's `parseFrontmatter`) | 2.9.1 | Parses staged frontmatter | Pi's own loader uses it (`<PI>/utils/frontmatter.js:1`) |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `node:test` + `strong-mock` | built-in / dev dep | Unit pairs | Every new or changed source |
| `@cucumber/cucumber` | 13.3.0 | Behavioral scenarios | Every user-visible behavior |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| One early handler | Refuse inside `invokeBridgedSkill`/`invokeStagedCommand` (the probe's first idea) | The hooks bridge's `UserPromptSubmit` and `UserPromptExpansion` handlers run before those handlers, so D-RG8-01's "no hook runs" fails; the run settings boundary and the STOP-07 reset run too |
| One early handler | Carry a `refused` flag through `resolveTypedExpansion` | Only the `UserPromptExpansion` handler calls the resolver; `UserPromptSubmit` runs first and never calls it. Needs a bridge change and still lets the run settings and the STOP-07 reset run |
| The shared table | Read the one staged file per typed line | Closes two narrow fail-open cases (see Pitfall 6) at the cost of a second reader path and private helpers exported from two orchestrators; the menu still needs the table |
| A new custom type | Reuse `claude-fork-result` with `status: "refused"` | Zero new step, but a JSON or RPC client reads a refusal as a fork result |

**Installation:** none.

## Package Legitimacy Audit

No package is installed or added. **Packages removed due to [SLOP]:** none. **Packages flagged [SUS]:** none.

## Answers to the eleven questions

### Q1. The order of the `input` handlers, Pi's results, and the smallest change

**Registration order at HEAD** (one extension, so Pi keeps this order):

| # | Handler | Registered at | What it does with a typed line |
|---|---------|---------------|-------------------------------|
| 1 | Run settings boundary | `index.ts:203` -> `edge/run-settings.ts:122-125` | `record.inputArrived(event.streamingBehavior !== undefined)`: an idle input drops pending starts; returns `continue` |
| 2 | `UserPromptSubmit` dispatch | `index.ts:273` -> `bridges/hooks/event-router.ts:1944-1956` | Runs the hooks for every line in a main session |
| 3 | `UserPromptExpansion` dispatch | `event-router.ts:1958-1967`, `1435-1483` | Calls `resolveTypedExpansion`, then the hooks, for a line that names a template or skill |
| 4 | STOP-07 reset and run phase | `event-router.ts:2109-2118` | `runPhase.inputQueued(event)`, resets the Stop loop counter |
| 5 | Autoupdate arm | `index.ts:452` | Arms the background autoupdate pass on the first message |
| 6 | Skill alias handler | `index.ts:483` -> `edge/skill-aliases.ts:285-323` | Invokes a bridged skill, rewrites a command alias to the Pi name |
| 7 | Command invocation handler | `index.ts:490` -> `edge/command-invocation.ts:178-194` | Fills a staged command |

`[VERIFIED: <EXT>/index.ts:198-203,273-278,452,483-490]`, `[VERIFIED: <EXT>/bridges/hooks/event-router.ts:1944-1967,2100-2118]`, `[VERIFIED: <EXT>/edge/run-settings.ts:122-125]`.

**What Pi does with each result** `[VERIFIED: <PI>/core/extensions/runner.js:1215-1248]`:

```js
/** Emit input event. Transforms chain, "handled" short-circuits. */
async emitInput(text, images, source, streamingBehavior) {
  ...
  for (const { ext, handlers } of snapshotEventHandlers(this.extensions, "input")) {
    for (const handler of handlers) {
      ...
        const result = (await handler(event, ctx));
        if (result?.action === "handled")
          return result;
        if (result?.action === "transform") {
          currentText = result.text;
          currentImages = result.images ?? currentImages;
        }
```

- `continue` (or `undefined`): the next handler gets the same text.
- `transform`: the next handler gets the new text (this is how a command alias reaches the command handler as `/<Pi name>`).
- `handled`: `emitInput` returns at once. **No later handler runs.** `_runInputHandlers` then returns `undefined` and `_preparePrompt` reports `"handled"` and returns, so Pi expands nothing and starts no run `[VERIFIED: <PI>/core/agent-session.js:1688-1699,1782-1798]`.
- A handler that throws is reported through `emitError` and the chain goes on (`runner.js:1236-1243`). NFR-2 asks the handler not to throw anyway.

**The smallest change:** one new `input` handler, registered right before `registerRunSettingsEarly(pi, runRecord, toolLimitJudge)` at `index.ts:203` (after `pluginNames` exists at `index.ts:198`). For a refused line it posts the message and answers `handled`. Handlers 1 to 7 then never run for that line, so:

- no `UserPromptSubmit` and no `UserPromptExpansion` hook runs (D-RG8-01);
- the run record keeps its pending starts and changes no level or model;
- the STOP-07 counters and `runPhase` are not touched, which is right, because nothing is queued;
- the autoupdate pass is not armed by a refused line;
- the alias and command handlers never fill a body, run a `!` command, resolve a model, call `record.expect`, or start a fork.

**How the hooks bridge learns of the refusal:** it does not need to. It never sees the line. `RegisterHooksBridgeOptions` (`event-router.ts:958-975`) and `TypedExpansion` (`event-router.ts:947-957`) stay as they are.

**Can the same resolver carry the refusal?** It can share its precedence, not its call site. `createTypedExpansionResolver` (`orchestrators/typed-expansion.ts:141-165`) is called only by the `UserPromptExpansion` handler, which runs after `UserPromptSubmit`. Recommendation: add a second factory, `createTypedRefusalResolver(pi, names)`, in the same module, built on the same private precedence (`namedExpansion`, `typed-expansion.ts:114-135`), so the two cannot drift. The edge handler calls it. The planner may instead extract the precedence into an exported function; one copy only, because `fallow dupes` fails on a clone.

`[VERIFIED: <EXT>/orchestrators/typed-expansion.ts:114-165]`

### Q2. The refusal message: the fork's form, what the model gets, what each mode shows

**Phase 6's form** `[VERIFIED: <EXT>/edge/fork-output.ts:33-71,185-212]`:

```ts
// The custom type of the message that holds a fork's result.
const FORK_RESULT_CUSTOM_TYPE = "claude-fork-result";
...
    pi.sendMessage(
      {
        customType: FORK_RESULT_CUSTOM_TYPE,
        content: `${message.typed}\n\n${message.text}`,
        display: true,
        details: { status: message.status },
      },
      { triggerTurn: false },
    );
```

- `message.typed` is `subject.shown`, the typed token with its slash and no arguments, such as `/skill:demo-fork` (`skill-aliases.ts:214,252`; `command-invocation.ts:64,147`).
- The renderer is `new Text(shownResult(message))`, where `shownResult` passes `content` through `terminalSafeHookNotice` and shows nothing for another shape (`fork-output.ts:185-208`).
- In print mode the fork also calls `notifyForkResult` (raw kind `fork-result`), which shows nothing there either, because Pi's print mode gives `ctx.ui.notify` no output (06-07-SUMMARY, R7).

**What Pi does with the message** `[VERIFIED: <PI>/core/agent-session.js:1997-2041]`:

- Idle, `triggerTurn: false`: `_appendCustomMessage` writes a session entry, rebuilds the agent context from the session (`_refreshFinalizedContext`, `agent-session.js:642-649`), and emits `message_start` and `message_end`. No run starts.
- Streaming, `triggerTurn: false`: the message waits in `_pendingCustomMessages` and is appended at the next `turn_end` (`agent-session.js:866-873`) or at the end of the run (`1564-1569`).
- The next model call gets it as a user-role text: `case "custom"` maps `content` to `{ role: "user", content: [{ type: "text", text }] }` `[VERIFIED: <PI>/core/messages.js:97-104]`.
- `pi.sendMessage` returns `void` on `ExtensionAPI` (`<PI>/core/extensions/types.d.ts:1312-1315`), so the fork does not await it.

**What each mode shows:**

| Mode | Shown | Source |
|------|-------|--------|
| Terminal | The renderer's text: the typed line, a blank line, the refusal | `fork-output.ts:205-208` |
| RPC (the cucumber profile Pi) | `message_start`/`message_end` events with `role: "custom"` | `agent-session.js:2036-2041`; the fork step reads `message_end` (`features/step_definitions/skill/fork.steps.ts:55-64`) |
| JSON | The same session events | 06-01-SUMMARY (the fork's json scenario) |
| Print | Nothing | 06-CONTEXT R7, 06-07-SUMMARY |

**The name.** D-RG8-01: the text holds the name "with no slash and no arguments". The probe's text form is `Ask Claude to use the "probeplug:uih" skill for you.` (no slash), and its context form is `/probeplug:uih` (with the slash, no arguments) `[CITED: 08-UPSTREAM-PROBE.md:29,39]`. So the message content is `/${token}\n\n${refusal(token)}`, where `token` is the typed token without its slash. The two sides agree with D-RG8-01 and with the fork's `typed` line.

**What must be reused or generalized:** generalize `postForkMessage` (`fork-output.ts:54-71`) into an exported `postTypedMessage(pi, customType, { typed, text, status })` and export the renderer (`(message) => new Text(shownResult(message))`). The fork keeps `claude-fork-result`. The refusal gets its own custom type (recommended: `claude-typed-refusal`) with `details: { status: "refused" }`, so `shownResult`'s `details` check passes. A new custom type needs its own renderer registration and a new harness step; reusing `claude-fork-result` needs neither but mislabels the message for RPC and JSON clients (Open Question 1).

**The print-mode notice.** Recommendation: none. The fork's `fork-result` notice prints nothing in print mode either; a refusal notice would need a new raw kind, a wire schema change, `npm run schema:generate`, and entries in `docs/json-output.md` and `docs/output-catalog.md`, which are build inputs. D-RG8-01 says "In print mode, Pi shows nothing".

**What Claude Code puts in context that this does not:** the `<local-command-caveat>` and `<local-command-stdout>` wrappers `[CITED: 08-UPSTREAM-PROBE.md:39]`. Phase 6's form has no wrappers either; D-RG8-01 picks that form. A named difference.

### Q3. One reader of `user-invocable`

**Where frontmatter is parsed today:**

- Staged skill: `invokeBridgedSkill` reads and parses the file that Pi loaded (`orchestrators/skill-invocation.ts:315-320`); the read paths parse it again (`452-476`, `582-601`).
- Staged command: `prepareCommand` (`orchestrators/command-invocation.ts:320-343`), `modelListing` (`451-470`).
- The plugin name table: `entryClaim` parses each loaded staged skill and command once per session (`orchestrators/skill-alias-state.ts:222-236`).
- `domain/invocation-frontmatter.ts` holds only the install warnings and `shownValue`; it does not parse.

**How `disable-model-invocation` is read today:** strictly `=== true`, in Pi's skill loader (`<PI>/core/skills.js:262,284`), in `expandStagedCommand` and `listingText` (`command-invocation.ts:380,431`), and in the agents' skill preload (`bridges/agents/skill-preload.ts:89`). D-RG8-04 leaves these as they are.

**What staging keeps.** A skill's staged frontmatter keeps the author's bytes except `description` (`bridges/skills/frontmatter-degrade.ts:12-17`). A command's staged frontmatter is every source key re-emitted as `JSON.stringify(key): JSON.stringify(value)` (`bridges/commands/staged-command.ts:227-236`), so a parsed value keeps its type; `test/bridges/commands/staged-command.test.ts:459-464` pins `"user-invocable": false` in the staged text. So an install from an earlier release already carries the field: no reinstall and no `schemaVersion` change (GEN-01).

**What Pi's parser gives** (probe this session: Pi's `parseFrontmatter` on `user-invocable: <value>`):

| Written | Parsed | Claude Code (probe) | Rule below |
|---------|--------|---------------------|-----------|
| absent | key absent | runs | runs |
| `true`, `TRUE` | boolean `true` | runs | runs |
| `"true"`, `"True"` | string | runs | runs |
| `yes`, `YES`, `"yes"` | string | runs | runs |
| `on` | string `"on"` | runs | runs |
| `1` | number `1` | runs | runs |
| `false`, `False` | boolean `false` | refused | refused |
| `"false"`, `"FALSE"` | string | refused | refused |
| `no`, `"no"`, `off` | string | refused | refused |
| `0`, `2` | number | refused | refused |
| `""` | string `""` | refused | refused |
| `null`, empty, `~` | `null` | refused (`null`) | refused |
| `[]` | array `[]` | refused | refused |
| `maybe` | string | refused | refused |
| `"1"` | string `"1"` | not probed | runs `[ASSUMED]` |
| `1.0` | number `1` | not probed | runs `[ASSUMED]` |
| `" true "` | string with spaces | not probed | refused `[ASSUMED]` |
| `[true]` | array | not probed | refused `[ASSUMED]` |
| `On`, `Y` | string | not probed | `On` runs (any case), `Y` refused `[ASSUMED]` |

`[CITED: 08-UPSTREAM-PROBE.md:41-48]` for the Claude Code column. The parsed column is the probe run this session; its output is in this session's log.

**The rule** (pure, in `domain/`; recommended module `domain/user-invocable.ts`, paired with `test/domain/user-invocable.test.ts`):

```ts
// Claude Code reads a frontmatter boolean as true only when it spells true.
const TRUE_WORDS: ReadonlySet<string> = new Set(["true", "yes", "on", "1"]);

/** A frontmatter value that Claude Code reads as true. */
function spellsTrue(value: unknown): boolean {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return value === 1;
  }

  return typeof value === "string" && TRUE_WORDS.has(value.toLowerCase());
}

/** D-RG8-03: a staged skill or command the user may type. */
export function isUserInvocable(frontmatter: Readonly<Record<string, unknown>>): boolean {
  return !Object.hasOwn(frontmatter, "user-invocable") || spellsTrue(frontmatter["user-invocable"]);
}
```

Two traps: `setValue` in `domain/invocation-frontmatter.ts:53-56` treats `null` and a blank string as "not set", which is the opposite of this rule; do not reuse it. And `WAITING_BACKGROUND_VALUES` in `domain/fork-plan.ts:30` is a "spells false" list for `background`, also a different rule. `spellsTrue` stays private until SKILL-03 / CMD-03 needs it for `disable-model-invocation` (out of this phase; a private function keeps fallow quiet).

**The text** goes beside it, like `forkBackgroundLine` in `domain/fork-plan.ts:87-92`:

```ts
/** D-RG8-01: Claude Code's refusal of a typed call; `typedName` has no slash and no arguments. */
export function userInvocableRefusal(typedName: string): string {
  return `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "${typedName}" skill for you.`;
}
```

The string is verbatim from `[CITED: 08-UPSTREAM-PROBE.md:29,32]`.

**Who calls the rule:** `entryClaim` in `orchestrators/skill-alias-state.ts`, once per loaded staged file per session (Q7). Nothing else. `userInvocableRefusal` is called by the edge handler.

### Q4. Every typed form, and what keeps the model's starts apart

**Forms that reach the extension's `input` handlers** (Pi runs a registered extension command before the `input` handlers, `agent-session.js:1737-1745`, so `/claude:plugin` never reaches them):

| Typed | Kind | Who handles it today | Pi name to look up | Typed name in the text |
|-------|------|----------------------|--------------------|------------------------|
| `/skill:demo-quiet a b` | skill, Pi's form | alias handler, `token.startsWith("skill:")` (`skill-aliases.ts:300-302`) | `skill:demo-quiet` | `skill:demo-quiet` |
| `/demo:quiet a b` | skill alias, `<plugin>:<dir>` or `<plugin>:<name>` | alias handler, table (`skill-aliases.ts:307-317`) | `skill:demo-quiet` | `demo:quiet` |
| `/quiet a b` | skill alias, bare frontmatter `name` | alias handler, table | `skill:demo-quiet` | `quiet` |
| `/demo:hidden x` | command, Pi template name | command handler (`command-invocation.ts:183-193`); the alias handler passes it (`skill-aliases.ts:295-298`) | `demo:hidden` | `demo:hidden` |
| `/demo:demo-hidden x` | command alias, stored Claude name (D-PG11-01) | alias handler rewrites to `/demo:hidden` (`skill-aliases.ts:160-166`), command handler fills it | `demo:hidden` | `demo:demo-hidden` |
| `/demo:hush`, `/hush` | command alias from a frontmatter `name: hush` | same as above | `demo:hidden` | `demo:hush`, `hush` |

With and without arguments the typed name is the token (`/^\/(\S+)(?=\s|$)/`, `skill-aliases.ts:290`, `typed-expansion.ts:32`). The command alias forms show why the refusal must come before the alias handler: after the rewrite, the command handler sees only `/demo:hidden` and cannot name the alias the user typed.

**Sources** `[VERIFIED: <PI>/core/extensions/types.d.ts:937-949]`:

```ts
export type InputSource = "interactive" | "rpc" | "extension";
...
    /** How the input will be delivered during streaming, or undefined when idle */
    streamingBehavior?: "steer" | "followUp";
```

`interactive` and `rpc` refuse; `extension` passes, as both handlers already do (`skill-aliases.ts:286-288`, `command-invocation.ts:179-181`). `sendUserMessage` always sends `source: "extension"` (`agent-session.js:2083-2089`).

**The model's starts never pass through `input`:**

- `run_plugin_command` is a registered tool (`edge/command-tool.ts:248`) over `expandStagedCommand` and `listModelCommands` (`command-tool.ts:96`); neither reads `user-invocable` (`command-invocation.ts:369-399,430-443`).
- The read of a `SKILL.md` is a `tool_result` handler (`edge/skill-read.ts:221`) over `fillSkillRead`, `stagedSkillSettings`, and `stagedSkillFork` (`skill-read.ts:38-41`); none reads `user-invocable`.

What keeps them apart: the refusal lives only in the new `input` handler, and the rule's only caller is the table builder. The listing of `run_plugin_command` and Pi's `<available_skills>` keep listing a `user-invocable: false` command or skill, as Claude Code does (`[CITED: 08-UPSTREAM-PROBE.md:52]`). A unit test of `listModelCommands` with `user-invocable: false` pins the listing (optional; the scenario of Q10 proves the run).

### Q5. What must not happen before the refusal, and the exact insertion point

With the early handler, the insertion point is one place: a new `pi.on("input", ...)` registered between `index.ts:198` (`const pluginNames = ...`) and `index.ts:203` (`registerRunSettingsEarly(...)`). The existing handlers need no insertion. For the record, these are the points that a refused line never reaches:

| Must not happen | Where it would happen | Why it does not |
|-----------------|-----------------------|-----------------|
| Run settings boundary | `run-settings.ts:122-125` | Registered after the refusal handler |
| `UserPromptSubmit` hooks | `event-router.ts:1944-1956` | Registered after |
| `UserPromptExpansion` synthetic event and hooks | `event-router.ts:1474-1482` | Registered after |
| `!` command of a skill | `skill-invocation.ts:243-250` (in `fillSkill`) | The alias handler never runs |
| `!` command of a command | `command-invocation.ts:264` (in `renderCommand`) | The command handler never runs |
| Body fill | `fillSkill`, `renderCommand` | Same |
| Model resolve and the D-RG7-03 warning | `skill-aliases.ts:254`, `command-invocation.ts:148` (`resolveRunModel`) | Same |
| `record.expect` (effort, limits, model switch) | `skill-aliases.ts:141-143`, `command-invocation.ts:137-139` | Same |
| Fork start | `skill-aliases.ts:259-278`, `command-invocation.ts:153-172` (`runTypedFork`) | Same |

The resolver itself must do nothing with a side effect: read `pi.getCommands()`, await the shared table, and look up a set.

### Q6. A refused line typed while a run is open

- The terminal sends a line typed during a run as `session.prompt(text, { streamingBehavior: "steer" })` (`<PI>/modes/interactive/interactive-mode.js:2899-2906`); RPC passes the client's `streamingBehavior` (`<PI>/modes/rpc/rpc-mode.js:324`). The `input` event then carries `streamingBehavior` (`agent-session.js:1786`).
- `handled` makes `_preparePrompt` return `undefined` before `_queuePrompt` (`agent-session.js:1753-1760,1817-1829`), so nothing is steered or queued and the run is not changed. RPC reports the disposition `handled`.
- The message, posted with `triggerTurn: false` while streaming, waits in `_pendingCustomMessages` and is appended at the next `turn_end` (`agent-session.js:2022-2028`, `866-873`). The session is rebuilt from the entries (`642-649`), so **the run's next model call holds the refusal**. Claude Code waits for the whole turn, so its model sees the refusal only at the user's next prompt `[CITED: 08-UPSTREAM-PROBE.md:24]`. This is a named difference (Open Question 2). A typed waiting fork during a run behaves the same way today.

### Q7. The menu

- `aliasProvider` (`skill-aliases.ts:90-122`) wraps Pi's autocomplete. It adds rows only when the typed text starts with `/`, is not `/skill:`, has no space, and holds a colon. It reads the shared table (`names.get`) and calls `appendAliasSuggestions` (`59-87`), which adds each alias that contains the query and is not already a native row.
- The staged frontmatter for the rows is read in `entryClaim` (`skill-alias-state.ts:222-236`), once per session per directory and trust state (`createPluginNamesCache`, `422-451`; cleared at `session_start`, `skill-aliases.ts:197-200`). There is no other completion cache for these rows; `shared/completion-cache.ts` serves `/claude:plugin` arguments only.
- **The change:** `entryClaim` adds `userInvocable: isUserInvocable(frontmatter)` to `EntryClaim` (a claim whose file cannot be read stays invocable: the invocation then aborts with "Cannot read the skill"). `loadPluginNames` (`375-408`) adds one member to `PluginNames`:

  ```ts
  /** D-RG8-04: the Pi names (`skill:<generated name>`, or a command's) of the loaded bridged skills and commands that the user may not type. */
  readonly notUserInvocable: ReadonlySet<string>;
  ```

  built from every claim of both kinds (not only those with a record). A small exported helper gives an alias target's Pi name (`skill:${generatedName}` or `name`). `aliasProvider` passes only the entries whose target is not in the set. The alias stays in `aliases`, because the refusal resolver needs it to refuse `/demo:quiet` with the name the user typed.
- Pi's own rows (`/skill:demo-quiet`, the template `/demo:hidden`) stay: Pi offers no per-row hiding (D-CF1-09's reason, now a named residual).
- A required member forces updates of each `PluginNames` literal in tests: `test/edge/skill-aliases.test.ts`, `test/edge/skill-read.test.ts`, `test/orchestrators/skill-alias-state.test.ts`, `test/orchestrators/typed-expansion.test.ts`, and the shared double `test/orchestrators/run-settings/tool-call-doubles.ts` (a non-`.test.ts` file under `test/`, so `check:commit` runs every pair).
- **With `disable-model-invocation: true` as well:** the user is refused by the new rule. The model: a command is left out of `run_plugin_command`'s list and refused by it with Claude Code's text (`command-invocation.ts:380-384,431-433`), pinned by `features/slash-command/model-runs.feature:103-126`. A skill is left out of Pi's `<available_skills>` (`<PI>/core/skills.js:262,284`), but a model that reads its `SKILL.md` by path still gets the filled file, because the read path does not refuse (D-CF2-09). That is "as far as the existing code for the second field goes"; nothing changes. The docs should say so.

### Q8. Install, `info`, and `list`

Nothing names `user-invocable` at install, in `info`, or in `list`. The only code mention is a comment, `domain/invocation-frontmatter.ts:66-68` ("`user-invocable` is its own divergence, D-CF1-09."), which should now say that the field applies to typed starts (D-RG8-01). `test/domain/invocation-frontmatter.test.ts:60-70` keeps `"user-invocable": false` in its "no warning" row, which stays true. The two install scenarios that list the field among "fields pi honors or that have their own decision" (`features/skill/frontmatter.feature:104-125`, `features/slash-command/frontmatter.feature:90-114`) stay true. No install, info, or list output changes.

### Q9. The pinned old behavior

| File and line | Pins | After this phase |
|---------------|------|------------------|
| `features/skill/frontmatter.feature:309-326` "A skill that is not user-invocable stays listed, because pi cannot hide a skill's slash command" | Pi's `/skill:demo-quiet` row | Stays true. Retitle to say Pi's own row stays (D-RG8-04 residual) |
| `features/skill/frontmatter.feature:328-353` "A skill that is not user-invocable runs on its slash command, ..." | The body reaches the model | Replace: the typed call is refused, no model call, the refusal message |
| `features/slash-command/frontmatter.feature:116-137` "A command that is not user-invocable is still listed, because pi cannot hide a template" | Pi's template row | Stays true; retitle as above |
| `features/slash-command/frontmatter.feature:139-165` "A command that is not user-invocable runs when the user types it" | The body reaches the model | Replace: refused |
| `docs/skills-commands-compatibility.md:100` | "keeps the skill or command listed, and you can still type it (D-CF1-09 ..., D-CF3-02 ...)" | Typing it is refused with Claude Code's text; Pi's own row stays (Pi gap); the alias rows leave it out; the model can still run it |
| `docs/skills-commands-compatibility.md:397` (Status table) | `⚠ still listed, and runs when you type it` | `⚠ refused when typed, as upstream; Pi's own row stays` |
| `docs/skills-commands-compatibility.md:23-29` (Alias suggestions) | Every alias is suggested | Add: an alias of a skill or command that you may not type is not suggested |
| `docs/research/parity-gaps/skills-commands.md:77,159,307-312,370,393` | CMD-08 open, D-CF3-02 stale | Mark CMD-08 closed by D-RG8-01; line 370's Pi-gap row keeps the hiding residual |
| `docs/prd/parity-gaps-prd.md:177,286,407,992` | CMD-08 proposed; row 12 stale reason | Mark done by FMRUN-07 / D-RG8-01 |
| `docs/competitive-analysis/pi-code-areas.md:89,101`; `docs/competitive-analysis/pi-code.md:85,161,194` | "Still listed, and still runs (Pi gap)"; PC-12 open | "Refused when typed; Pi's row stays"; PC-12 done |
| `docs/hooks-compatibility.md:219-258` (UserPromptExpansion) | Hooks run for every typed template or skill | Add: a refused typed line runs neither `UserPromptSubmit` nor `UserPromptExpansion` (D-RG8-01) |
| `domain/invocation-frontmatter.ts:66-68` | Comment names D-CF1-09 | Name D-RG8-01 |
| `.planning/PROJECT.md:46`, `:522`, `:2477`, `:2494`, `:2534` | Milestone scope line; component-features divergence line; D-CF1-09, D-CF2-09, D-CF3-02 rows | Amendments naming D-RG8-01 (Q11) |

README files do not mention the field (grep this session). `.planning/research/ARCHITECTURE.md:362-365` (B7) proposed refusing in the orchestrators with `notifyUsageError`; that milestone research is superseded by D-RG8-01 and needs no edit.

### Q10. The scenarios this phase needs

**Existing steps that cover them** (read this session):

- `pi runs with the scripted model`; the skill and command file `Given`s; `the published plugin ... has these hooks, each recording its runs:`; `the user has reloaded pi`; `the scripted model plays these steps:`.
- `the user prompts {string}` (`features/step_definitions/session.steps.ts:200-205`): an RPC prompt, so `source: "rpc"`.
- `the model receives these calls:` (call, role, text), `the hooks record no runs` (`hook/runs.steps.ts:197`), `pi's model is {string}`, `pi's thinking level is {string}` (`model.steps.ts`).
- `the user types the slash command prefix {string} in pi's terminal` and `pi's terminal menu offers these slash commands:` (`slash-command/frontmatter.steps.ts:131-153`). The menu step needs at least one drawn row, so the prefix must keep one row (two skills `quiet` and `quick`, prefix `/demo:qu`).
- `the turn calls no model and posts one fork result message with this content:` (`skill/fork.steps.ts:166-180`), which reads `message_end` records of `customType: "claude-fork-result"` only.

**Missing steps (Wave 0):**

1. `the turn calls no model and posts one refusal message with this content:`, the fork step's sibling for the new custom type. It should also assert that the turn appended no `claude-plugin` entry, so a D-RG7-03 model warning or a `notifyUsageError` fails it.
2. A `When` that types a line during a run and expects the disposition `handled`. The existing `the user prompts {string} and steers with {string} once the running tool has created {string}` (`model.steps.ts:529-545`) asserts `"queued"`, so it fails for a refused line. Reuse its private helper `promptAndActWhileToolRuns`.
3. Optional: `the project has no file {string} after the refusal`, beside `... after the fork` (`fork.steps.ts:258`) and `... after a tool hook` (`hook/tool-use.steps.ts:279`), for the `!` command proof.

**How a scenario proves "no model turn" and "the next call holds the refusal":**

```gherkin
When the user prompts "/demo:quiet a b"
Then the turn calls no model and posts one refusal message with this content:
  """
  /demo:quiet

  This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:quiet" skill for you.
  """
When the user prompts "And then?"
Then the model receives these calls:
  | call | role | text                                                                                                                                 |
  | 1    | user | /demo:quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:quiet" skill for you. |
  | 1    | user | And then?                                                                                                                            |
```

This mirrors `features/skill/fork.feature:7-41`. Each scenario fails without the change, because today the body reaches the model in call 1.

**Recommended scenarios** (titles are suggestions; the writer owns the step text):

| Feature file | Scenario | Fails without the change because |
|--------------|----------|----------------------------------|
| `features/skill/frontmatter.feature` (replaces 328-353) | A skill that is not user-invocable is refused when the user types it, and the next model call holds the refusal | Today call 1 holds the body |
| new `features/skill/typed-refusal.feature` | Outline over `/skill:demo-quiet`, `/demo:quiet`, `/quiet`: the refusal names the name as typed | Same |
| same | No `UserPromptSubmit` or `UserPromptExpansion` hook runs for a refused skill | Today both run |
| same | A refused skill with `model:` and `effort:` changes neither the model nor the thinking level and warns about nothing | Today the run switches |
| same | A refused skill runs no `!` command | Today the command runs |
| same | Outline over values `false`, `no`, `"false"`, `0`, empty: each refuses (D-RG8-03) | Today each runs |
| same | A refused skill typed while a run is open adds nothing to the run, and the run's next call holds the refusal | Today it steers |
| `features/skill/model-reads.feature` | A skill the user may not type is refused when typed and still filled when the model reads it | First part |
| `features/skill/aliases.feature` | Pi's terminal menu leaves out the alias of a skill the user may not type | Today the row shows |
| `features/slash-command/frontmatter.feature` (replaces 139-165) | A command that is not user-invocable is refused when the user types it | Today the body runs |
| new `features/slash-command/typed-refusal.feature` | Outline over `/demo:hidden`, `/demo:hush`, `/hush` | Same |
| `features/slash-command/model-runs.feature` | A command the user may not type is refused when typed and runs through `run_plugin_command` | First part |
| same | A command with both fields is refused when typed and refused by the tool | First part |
| `features/slash-command/aliases.feature` | Pi's terminal menu shows the template row but no alias row of a command the user may not type | Today the alias row shows |

A fork that would start is proven by a unit test of the edge handler (the invocation dependency is never called) and by the Pi short-circuit that the hooks scenario already proves; a fork scenario would need the pi-subagents stand-in for no gain. Print mode has no observable output and gets no scenario; the docs name it.

### Q11. The records

- **Amend** (add "Amended by D-RG8-01 (runtime-gaps, ...)" to the rationale cell and keep the row): D-CF1-09 (`PROJECT.md:2477`), D-CF2-09 (`:2494`, only its `user-invocable` half), D-CF3-02 (`:2534`). D-CF3-02's reason ("In Pi the model cannot run any command") fell with the D-CF3-01 amendment; say so. Also the scope bullet at `:41-46` and the component-features line at `:522`.
- **Add** after D-RG7-07 (`:2903`), in the same column form and with "settled autonomously, pending the maintainer's review": D-RG8-01 (the refusal, its text, its form, before everything, a run in progress), D-RG8-02 (which starts), D-RG8-03 (which values), D-RG8-04 (the menu, Pi's rows a named gap, both fields), D-RG8-05 (records). Each names its evidence (`docs/research/<new file>`, the scenarios, the unit tests) and its reversibility. Add a `_Last updated:` footer line as `:3276` does.
- **Constraint:** the Upstream parity constraint is not amended; D-RG8-01 removes a divergence. No constraint needs a new ID.
- **REQUIREMENTS.md:** check FMRUN-07 (`:81`) and set its traceability row (`:162`) to Complete.
- **Evidence file:** copy `08-UPSTREAM-PROBE.md` to `docs/research/claude-user-invocable.md` (name is a suggestion), in the form of `docs/research/claude-skill-model.md:1-20`: a purpose paragraph that names the implementing files and the compatibility section, a "Source" section with the versions, the date, and the tag legend, and the probe's sections with repository paths and placeholders. Docs other than `docs/output-catalog.md` and `docs/json-output.md` are not build inputs (`.pre-commit-config.yaml:112`).
- **Compatibility page:** the lines of Q9, plus a short section (after "Frontmatter fields" or under "Model") that states the refusal, its text, the forms, the values, the menu, the model's starts, both fields, a run in progress, print mode, and the missing wrappers.
- `tmp/runtime-gaps-questionable-decisions.md` is gitignored (`.gitignore:106`); it already holds 8.1 to 8.3. The planner may add the new items of "Questionable decisions" there.

## Architecture Patterns

### System Architecture Diagram

```text
 user types "/demo:quiet a b"          (terminal: interactive / client: rpc)
            |
            v
 Pi prompt(): extension command?  --yes-->  command handler (never for a plugin item)
            | no
            v
 Pi emitInput: this extension's input handlers, in registration order
            |
   [0] typed refusal handler (NEW, index.ts before :203)
            |-- source "extension" --------------------------------> continue
            |-- token -> Pi name (typed-expansion precedence)
            |      template | skill: | alias (shared plugin name table)
            |-- Pi name in table.notUserInvocable ?
            |        no  -----------------------------------------> continue -> [1]..[7] as today
            |        yes
            v
   post custom message "claude-typed-refusal"  (display, no turn)
   content: "/demo:quiet\n\n<Claude Code's text>"
            |
            v
   return "handled"  ==> Pi stops the chain: [1] run settings, [2] UserPromptSubmit,
                          [3] UserPromptExpansion, [4] STOP-07, [5] autoupdate,
                          [6] alias handler (! commands, model, fork), [7] command handler
                          never run; Pi expands nothing and starts no run
            |
            v
   idle: entry appended now, shown, in context of the next call
   streaming: held until turn_end, then appended (the run's next call sees it)

 Model's starts (unchanged):  run_plugin_command tool ---> expandStagedCommand
                              read tool_result ---------> fillSkillRead / fork
```

### Recommended Project Structure

```text
extensions/pi-claude-marketplace/
├── domain/user-invocable.ts           # NEW: isUserInvocable, userInvocableRefusal
├── orchestrators/skill-alias-state.ts # + EntryClaim.userInvocable, PluginNames.notUserInvocable, alias Pi name helper
├── orchestrators/typed-expansion.ts   # + createTypedRefusalResolver (shared precedence)
├── edge/typed-refusal.ts              # NEW: registerTypedRefusal (input handler + renderer)
├── edge/fork-output.ts                # postForkMessage -> exported postTypedMessage; exported renderer
├── edge/skill-aliases.ts              # aliasProvider filters by notUserInvocable
└── index.ts                           # register the refusal before registerRunSettingsEarly
test/
├── domain/user-invocable.test.ts      # NEW pair
├── edge/typed-refusal.test.ts         # NEW pair
└── (updated) orchestrators/skill-alias-state, orchestrators/typed-expansion, edge/skill-aliases,
    edge/skill-read, edge/fork-output, index, orchestrators/run-settings/tool-call-doubles.ts
features/
├── skill/typed-refusal.feature        # NEW
├── slash-command/typed-refusal.feature# NEW
└── step_definitions/...               # the refusal message Then, the run-open When
```

### Pattern 1: Early handler, registered before what it must stop

**What:** a handler whose `handled` answer must keep later handlers from running is registered before them. D-RG5-03 already does this for `tool_call` ("Its early refusal registers before the hooks bridge, so no PreToolUse hook runs", `index.ts:199-203`).
**When to use:** the refusal must hide the line from hooks and run settings.

```ts
// Source: edge/run-settings.ts:122-125 (shape); Pi runner.js:1230-1232 (short-circuit)
export function registerTypedRefusal(
  pi: ExtensionAPI,
  resolve: TypedRefusalResolver,
): void {
  pi.registerMessageRenderer(TYPED_REFUSAL_CUSTOM_TYPE, typedMessageRenderer);
  pi.on("input", async (event, ctx) => {
    if (event.source === "extension") {
      return CONTINUE;
    }

    let refusal: TypedRefusal | undefined;
    try {
      refusal = await resolve(event.text, ctx);
    } catch (err) {
      hookDebugLog(`typed refusal skipped: ${err instanceof Error ? err.name : typeof err}`, "skills");
      return CONTINUE;
    }

    if (refusal === undefined) {
      return CONTINUE;
    }

    postTypedMessage(pi, TYPED_REFUSAL_CUSTOM_TYPE, {
      typed: `/${refusal.typedName}`,
      text: userInvocableRefusal(refusal.typedName),
      status: "refused",
    });
    return { action: "handled" };
  });
}
```

`TypedRefusalResolver`, `TYPED_REFUSAL_CUSTOM_TYPE`, `postTypedMessage`, and `typedMessageRenderer` are proposed names `[ASSUMED]`.

### Pattern 2: One table, two readers

**What:** the shared plugin name table (D-PG6-18) carries the flag, so the menu and the refusal read the same answer from the same read pass.

```ts
// Source: orchestrators/typed-expansion.ts:114-135 (precedence), skill-alias-state.ts:375-408 (table)
function piNameOf(token: string, commands: readonly Command[], names: PluginNames): string | undefined {
  if (commands.some((c) => c.source === "prompt" && c.name === token)) {
    return token;
  }

  if (token.startsWith(SKILL_PREFIX)) {
    return commands.some((c) => c.source === "skill" && c.name === token) ? token : undefined;
  }

  const target = names.aliases.get(token);
  return target === undefined ? undefined : aliasPiName(target);
}
```

The SK-6 check (a command of another source keeps its name, `typed-expansion.ts:151-160`) runs first, as in the expansion resolver.

### Anti-Patterns to Avoid

- **Refusing in `invokeBridgedSkill` or `invokeStagedCommand`:** both run after the hooks bridge; hooks would run for a refused line.
- **Refusing in the command handler after an alias rewrite:** the typed alias is lost; the text would name the Pi name.
- **`notifyUsageError` for the refusal:** a notice is not in the model's context and reads as an error; Claude Code's refusal is `is_error: false` and in context.
- **Reading `user-invocable` in `expandStagedCommand`, `listingText`, or the read paths:** the model must still run it (D-RG8-02).
- **Dropping the alias from `aliases`:** the refusal could no longer name `/demo:quiet`, and the line would reach the model as plain text.
- **Reusing `setValue` or `WAITING_BACKGROUND_VALUES`:** different rules (Q3).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Stopping later handlers | A shared "refused" flag read by each handler | Pi's `handled` short-circuit | Pi already ends the chain (`runner.js:1231-1232`) |
| Token precedence | A third copy of the alias/template/skill lookup | The private precedence in `typed-expansion.ts` | Two copies already must agree; `fallow dupes` fails on a clone |
| Reading staged frontmatter for the menu | A new read pass | `entryClaim` in `skill-alias-state.ts` | One read per session already exists |
| The message and its renderer | A new posting path | `postForkMessage` and `shownResult`, generalized | Same form (D-RG8-01), same terminal-safe renderer (T-06-05) |
| YAML booleans | A text parser of the raw line | Pi's `parseFrontmatter` result plus `spellsTrue` | The staged file is parsed by Pi's loader already |

**Key insight:** every part exists. The phase is one ordering decision (register early), one flag in an existing table, and one generalized helper.

## Common Pitfalls

### Pitfall 1: Hooks run for a refused line
**What goes wrong:** the refusal is added in the alias or command handler. **Why:** those register after the hooks bridge (`index.ts:273` vs `483,490`). **Avoid:** register the refusal before `registerRunSettingsEarly`. **Warning sign:** the "no hooks" scenario records `UserPromptSubmit`.

### Pitfall 2: `index.test.ts` pins the registration order
**What goes wrong:** `test/index.test.ts:451-647` uses strict mocks for every `pi.on` and `registerMessageRenderer` call in order. **Avoid:** add the new `registerMessageRenderer("claude-typed-refusal", ...)` and `pi.on("input", ...)` expectations before "run settings input" (`:451`).

### Pitfall 3: The model's call during a run sees the refusal
**What goes wrong:** a refusal posted while streaming is appended at `turn_end` and the run's next model call holds it (`agent-session.js:866-873,642-649`). The model may act on "Ask Claude to use the ... skill". **Avoid:** accept and name it (recommended), or defer the post to `agent_settled` (Open Question 2). **Warning sign:** the run-open scenario's call 2 lists the refusal.

### Pitfall 4: A required `PluginNames` member breaks five test files
**What goes wrong:** the typecheck fails in every test that builds a `PluginNames` literal. **Avoid:** update them in the same plan (Q7 lists them); `tool-call-doubles.ts` is shared support, so `check:commit` runs all pairs.

### Pitfall 5: The menu step needs one row
**What goes wrong:** a scenario whose only alias row is left out draws no menu, and `waitForMenu` fails (`slash-command/frontmatter.steps.ts:116-129`). **Avoid:** keep a second matching row (another skill, or Pi's own template row).

### Pitfall 6: Fail-open edges of the table
**What goes wrong:** the table cannot know of (a) a staged file that Pi loaded but no state record lists, or (b) a staged file rewritten by `update` after the table was loaded, before `/reload`. A typed `/skill:` or template line then runs. **Avoid:** accept as the same class as the aliases (recommended), or add a direct read of the one staged file in the resolver (Alternatives). **Warning sign:** none in normal use; the install ledger keeps state and files together.

### Pitfall 7: `null` and blank values
**What goes wrong:** reusing the project's "unset" helper treats `user-invocable:` (null) and `""` as absent, so they run. Claude Code refuses both. **Avoid:** test the key with `Object.hasOwn`, then `spellsTrue`.

### Pitfall 8: `fallow dead-code` on a domain export with no consumer
**What goes wrong:** a plan lands `isUserInvocable` or `userInvocableRefusal` before its caller. **Avoid:** land each export with its first production caller (the plan split below does).

### Pitfall 9: The fork helpers become a clone
**What goes wrong:** copying `postForkMessage` and `shownResult` into the refusal module fails `fallow dupes`. **Avoid:** generalize and export from `fork-output.ts`; update `test/edge/fork-output.test.ts` (load the `fallow` skill first, per AGENTS.md).

### Pitfall 10: A pi-subagents child refuses too
**What goes wrong:** a background child loads the whole extension; a task text that starts with a refused typed name is refused there. **Avoid:** recommended to accept (no special case); Open Question 6.

## Code Examples

### The table member (Q7)

```ts
// Source: orchestrators/skill-alias-state.ts:222-236, 375-408 (shapes as built)
async function entryClaim(kind, entry, dependencies): Promise<EntryClaim> {
  let frontmatter: Record<string, unknown>;
  try {
    frontmatter = parseFrontmatter(await dependencies.readFile(entry.file)).frontmatter;
  } catch (err) {
    hookDebugLog(`skill aliases skip ${entry.file}: ${errorMessage(err)}`, "skills");
    return { entry, names: [], menu: NO_MENU, userInvocable: true };
  }

  return {
    entry,
    names: kind.names(entry, frontmatter),
    menu: menuText(frontmatter),
    userInvocable: isUserInvocable(frontmatter),
  };
}
// In loadPluginNames: a skill entry's Pi name is `skill:${entry.name}`, a command's is `entry.name`.
```

### The menu filter (Q7)

```ts
// Source: edge/skill-aliases.ts:109-111
const { aliases, notUserInvocable } = await names.get(ctx.cwd, ctx.isProjectTrusted());
const offered = [...aliases].filter(([, target]) => !notUserInvocable.has(aliasPiName(target)));
return appendAliasSuggestions(typed, suggestions, offered);
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `user-invocable: false` listed and runnable (D-CF1-09, D-CF3-02) | Typed call refused with Claude Code's text; alias rows hidden; Pi's rows stay | This phase (D-RG8-01 to D-RG8-04) | Reverses an accepted deviation; needs the maintainer's review |
| D-CF3-02's reason "the model cannot run any command" | The model runs commands through `run_plugin_command` | D-CF3-01 amendment, 2026-11-02 | The reason was stale before this phase |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Claude Code reads `"1"` and `1.0` as true, and `" true "` and `[true]` as false | Q3 | One rare spelling differs from upstream; the unit table pins our choice |
| A2 | The run's next model call holds a refusal posted during the run (Pi rebuilds the context at `turn_end`) | Q6, Pitfall 3 | Read in Pi's code, not run; the run-open scenario will show it |
| A3 | JSON mode shows the refusal's message events as it shows the fork's | Q2 | Docs line would be wrong; no scenario pins it |
| A4 | The table's fail-open edges (Pitfall 6) are acceptable | Q7 | A rare state lets a refused skill run once |
| A5 | RPC input is a typed call and refuses (Claude Code's SDK `prompt` was not probed) | Q4 | An RPC client that sends a slash line for a model-only skill is refused |
| A6 | No special case in a pi-subagents child | Pitfall 10 | A delegated task that is a refused slash line is refused in the child |
| A7 | `/skill:demo-quiet` is named `skill:demo-quiet` in the text, as typed | Q4 | The model reads a name that is not Claude Code's; D-RG8-01's wording supports it |
| A8 | The proposed names (`claude-typed-refusal`, `notUserInvocable`, `postTypedMessage`, `edge/typed-refusal.ts`, `domain/user-invocable.ts`, `docs/research/claude-user-invocable.md`) | Patterns | Naming only |

## Open Questions

1. **A new custom type, or `claude-fork-result` with `status: "refused"`?**
   - Known: the fork's step and renderer key on `claude-fork-result`. Unclear: whether any RPC or JSON client of the user reads the type.
   - Recommendation: a new type, `claude-typed-refusal`, with the shared renderer and one new step. A refusal is not a fork result.
2. **When does a refusal typed during a run reach the conversation?**
   - Known: posted at once, Pi appends it at the next `turn_end`, and the run's later calls see it. Claude Code shows it after the run, and its model sees it at the next prompt.
   - Recommendation: post at once (D-RG8-01 "refused at once", Phase 6's behavior for a typed fork) and name the difference. The alternative, holding the message until `agent_settled`, adds a queue and one more handler.
3. **A print-mode notice?** Recommendation: none (Q2). Pi's print mode shows neither a message nor a notice.
4. **Table or direct read?** Recommendation: the table (Q7, Pitfall 6).
5. **The name for the `/skill:` form.** Recommendation: as typed, `skill:demo-quiet` (D-RG8-01). The Claude Code name `demo:quiet` would be the alternative.
6. **A pi-subagents child.** Recommendation: no special case; note it in the docs only if the planner finds a real path that sends a slash line as a child's task.
7. **The model-start scenarios do not fail without the change on their own.** Recommendation: combine the typed refusal and the model's start in one scenario per kind (Q10 table), so each fails without the change and proves FMRUN-07's whole sentence on the same command.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | All checks | ✓ | v26.15.1 (engines `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`) | -- |
| Pi | Host API, harness | ✓ | 1.9.1 | -- |
| `yaml` | Pi's frontmatter parser | ✓ | 2.9.1 | -- |
| `@cucumber/cucumber` | Scenarios | ✓ | 13.3.0 | -- |
| Python 3 | `features/lib/pi-tui-pty.py` (menu scenarios) | not probed | -- | The menu scenarios of earlier phases run on this machine |

No missing dependency blocks the phase.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` with `strong-mock` (unit); `@cucumber/cucumber` 13.3.0 (behavioral, profiles `adapter` and `builtin`) |
| Config file | `package.json` scripts; `cucumber.json`; `.fallowrc.json` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test file>`; `npm run test:coverage:direct -- <source or test>`; `npx cucumber-js --profile adapter --name '<scenario title>'` |
| Full suite command | `npm run check` |

### Phase Requirements -> Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FMRUN-07 / D-RG8-03 | Each value of the probe's table gives Claude Code's verdict; null and blank refuse | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/user-invocable.test.ts` | ❌ Wave 0 |
| FMRUN-07 / D-RG8-03 | Refusing values refuse (Outline) | cucumber | `npx cucumber-js --profile adapter features/skill/typed-refusal.feature` | ❌ Wave 0 |
| FMRUN-07 / D-RG8-01 | A typed skill and a typed command are refused; no model call; the next call holds the refusal | cucumber | `npx cucumber-js --profile adapter features/skill/frontmatter.feature features/slash-command/frontmatter.feature` | ✅ (scenarios replaced) |
| FMRUN-07 / D-RG8-02 | Every typed form refuses with the name as typed | cucumber | `features/skill/typed-refusal.feature`, `features/slash-command/typed-refusal.feature` | ❌ Wave 0 |
| D-RG8-02 | `extension` input passes; a resolver throw passes; a non-refused line passes | unit | `node ... --test test/edge/typed-refusal.test.ts` | ❌ Wave 0 |
| D-RG8-02 | Token precedence: template, `skill:`, alias, SK-6 | unit | `node ... --test test/orchestrators/typed-expansion.test.ts` | ✅ (cases added) |
| D-RG8-01 | No `UserPromptSubmit`/`UserPromptExpansion` hook runs | cucumber | `features/skill/typed-refusal.feature` | ❌ Wave 0 |
| D-RG8-01 | No model or effort change, no D-RG7-03 warning | cucumber | same | ❌ Wave 0 |
| D-RG8-01 | No `!` command runs | cucumber (+ unit: invocation never called) | same | ❌ Wave 0 |
| D-RG8-01 | A refused line during a run adds nothing to the run | cucumber | same | ❌ Wave 0 (new `When`) |
| D-RG8-01 | Registration order: refusal before run settings and the bridge | unit | `node ... --test test/index.test.ts` | ✅ (expectations added) |
| D-RG8-01 | The message's form and renderer | unit | `node ... --test test/edge/fork-output.test.ts test/edge/typed-refusal.test.ts` | ✅ / ❌ |
| FMRUN-07 | The model still runs the command (`run_plugin_command`) and still reads the skill | cucumber | `features/slash-command/model-runs.feature`, `features/skill/model-reads.feature` | ✅ (scenarios added) |
| D-RG8-04 | The alias menu leaves out a refused skill and command | cucumber + unit | `features/skill/aliases.feature`, `features/slash-command/aliases.feature`; `test/edge/skill-aliases.test.ts`, `test/orchestrators/skill-alias-state.test.ts` | ✅ (cases added) |
| D-RG8-04 | Both fields: typed refused, tool refused | cucumber | `features/slash-command/model-runs.feature` | ✅ (scenario added) |

### Sampling Rate

- **Per task commit:** the owner test of each changed source, then the pre-commit hook's `npm run check:commit`.
- **Per plan end:** `npm run check` in the worktree.
- **Phase gate:** `npm run check` green on the combined tree before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `test/domain/user-invocable.test.ts`: the value table (Q3), every row parsed by Pi's `parseFrontmatter` from YAML text so the test exercises the real types.
- [ ] `test/edge/typed-refusal.test.ts`: extension source, no refusal, refusal (message and `handled`), resolver throw (debug line, `continue`), renderer registration.
- [ ] Step: `the turn calls no model and posts one refusal message with this content:` (and no `claude-plugin` entry).
- [ ] Step: a run-open `When` that expects the disposition `handled`.
- [ ] Optional step: `the project has no file {string} after the refusal`.
- [ ] New feature files `features/skill/typed-refusal.feature`, `features/slash-command/typed-refusal.feature` (each needs a two- or three-line description).

## Recommended plan split

Four plans, one after another in one worktree. Each ends with `npm run check` green.

**08-01 The rule, the table, and the menu (D-RG8-03, D-RG8-04).** `domain/user-invocable.ts` with `isUserInvocable` (and its pair test); `EntryClaim.userInvocable`, `PluginNames.notUserInvocable`, the alias Pi name helper; `aliasProvider` filter; the `PluginNames` literal updates in five test files; scenarios: the two menu scenarios. Also copy the probe to `docs/research/claude-user-invocable.md` (a doc, not a build input). Depends on nothing. The rule's first consumer is the table, so fallow stays green.

**08-02 The refusal (D-RG8-01, D-RG8-02).** `userInvocableRefusal` in the domain module; `createTypedRefusalResolver` in `typed-expansion.ts`; `edge/typed-refusal.ts` and its pair test; `postTypedMessage` and the renderer generalized in `fork-output.ts` (with `test/edge/fork-output.test.ts`); `index.ts` registration before `registerRunSettingsEarly` and `test/index.test.ts`; the `invocation-frontmatter.ts` comment; the refusal message step; scenarios: the two replaced "runs" scenarios, the two retitled "listed" scenarios, the typed-form Outlines for skills and commands with the next-call context. Depends on 08-01 (`notUserInvocable`).

**08-03 What does not happen, and the model's starts (D-RG8-01, D-RG8-02, D-RG8-04).** Scenarios only, plus the run-open `When` and the optional file step: no hooks; no model or effort change and no warning; no `!` command; the value Outline; a run in progress; the model runs the command through the tool; the model reads the skill; both fields. Depends on 08-02. Each scenario fails when 08-02's registration line is removed; the executor checks that once by hand.

**08-04 Records and docs (D-RG8-05).** PROJECT.md amendments and the rows D-RG8-01 to D-RG8-05; REQUIREMENTS.md FMRUN-07; the compatibility page (Q9 lines and the new section), `docs/hooks-compatibility.md`, the parity-gap research, the PRD, the competitive analysis pages; the questionable-decisions file. Depends on 08-03, so the docs name the scenarios that exist. No build input changes, so the hook skips `check:commit`; the plan still ends with `npm run check` for the phase gate.

## Security Domain

`security_enforcement` is absent from `.planning/config.json`, so it is enabled. ASVS level 1.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | -- |
| V3 Session Management | no | -- |
| V4 Access Control | yes (a plugin author's "user may not type" rule) | One early handler; exact token match against Pi names; the shared table; the model's paths untouched by design |
| V5 Input Validation | yes | Pi's YAML parse; `spellsTrue` with no coercion of lists or objects; the typed token is `\S+` and must equal a known Pi name or alias |
| V6 Cryptography | no | -- |
| V7 Error handling and logging | yes | NFR-2: a resolver throw logs the error class only and passes the line |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A typed form the refusal does not cover (alias rewrite, `/skill:`, bare alias, other case) | Elevation of privilege (author's intent) | The handler runs before every rewrite and resolves all forms with the handlers' precedence; Pi names are case-sensitive in Pi's own lookup, so a case variant reaches no plugin item either |
| Input from another extension starts a model-only skill | Elevation of privilege | Accepted by D-RG8-02 (`source === "extension"` is not a typed call); same as today |
| Table fail-open (Pitfall 6) | Elevation of privilege | Accepted and documented; the install ledger keeps state and files together |
| Refused line leaks into hooks (a hook would see the prompt and could act or log it) | Information disclosure | Registered before the hooks bridge; Pi's `handled` short-circuit; a scenario with recording hooks proves "no runs" |
| Escape sequences in the typed token shown in the terminal (RPC client text) | Tampering | The token must equal a staged name to be refused; the renderer passes content through `terminalSafeHookNotice` (T-06-05) |
| A plugin-controlled name in the model's context (prompt injection through the refusal text) | Tampering | The name is one the user typed and the plugin installed; it has no whitespace; the same text was already in context as the typed line before this phase |
| A model-only skill started by the model after reading "Ask Claude to use ..." during a run | Elevation of privilege | Accepted: the user asked for it, and the model may run it (D-RG8-02); named difference (Pitfall 3) |
| Debug line with a path or credential | Information disclosure | Log `err.name` only, as `edge/run-settings.ts:30-34` does; `hookDebugLog` redacts anyway (D-SG-35) |

## Questionable decisions

Each is a choice that D-RG8-01 to D-RG8-05 do not fix. The maintainer may want to review it.

1. **The hooks bridge is not told anything.** The refusal registers before it, so it never sees the line; no `UserPromptSubmit` hook can observe or log a refused line. A user who audits prompts with such a hook sees nothing for it. Claude Code behaves the same way (probe u1).
2. **The STOP-07 reset, the run phase, and the autoupdate arm skip a refused line.** Nothing is queued, so this is correct for the run phase; a refused line also does not count as "a genuine user input" for the Stop loop counter.
3. **A new custom type, `claude-typed-refusal`** (Open Question 1).
4. **No print-mode notice** (Open Question 3).
5. **A refusal during a run is in the run's later model calls** (Open Question 2, Pitfall 3).
6. **The table, not a direct read** (Open Question 4, Pitfall 6).
7. **`/skill:demo-quiet` is named `skill:demo-quiet`** in the text (Open Question 5).
8. **RPC input refuses; a pi-subagents child refuses** (A5, A6).
9. **The value rule for unprobed spellings** (A1): numbers other than 1 refuse, strings are not trimmed, lists refuse.
10. **No wrappers in context.** The model gets `/<name>` and the text, not Claude Code's `<local-command-caveat>` and `<local-command-stdout>` (D-RG8-01 picks Phase 6's form).
11. **Combined scenarios** for "refused when typed, run by the model" (Open Question 7). One scenario has two `When`s; the cucumber rules allow that when one behavior needs it.
12. **The skill read path still runs a skill with both fields** when the model reads its file by path. D-RG8-04 limits the change to "the existing code for the second field".

## Sources

### Primary (HIGH confidence)

- `<PI>/core/extensions/runner.js:1215-1248` (`emitInput`), `<PI>/core/agent-session.js:642-649,866-873,1564-1569,1688-1699,1737-1798,1817-1829,1997-2041,2083-2089`, `<PI>/core/messages.js:97-104`, `<PI>/core/extensions/types.d.ts:937-959,1312-1315`, `<PI>/core/skills.js:262,284`, `<PI>/utils/frontmatter.js:1-25`, `<PI>/modes/interactive/interactive-mode.js:2899-2906`, `<PI>/modes/rpc/rpc-mode.js:324`.
- `<EXT>/index.ts`, `edge/skill-aliases.ts`, `edge/command-invocation.ts`, `edge/run-settings.ts`, `edge/fork-output.ts`, `edge/skill-read.ts`, `edge/command-tool.ts`, `orchestrators/skill-invocation.ts`, `orchestrators/command-invocation.ts`, `orchestrators/typed-expansion.ts`, `orchestrators/skill-alias-state.ts`, `orchestrators/run-settings/run-record.ts:565-584`, `bridges/hooks/event-router.ts:935-975,1424-1483,1944-1967,2100-2118`, `domain/invocation-frontmatter.ts`, `domain/fork-plan.ts:27-92`, `bridges/commands/staged-command.ts:95-236`, `bridges/skills/frontmatter-degrade.ts:1-60`, `shared/notification-dispatch.ts:495-526`.
- Features and steps: `features/skill/frontmatter.feature`, `features/slash-command/frontmatter.feature`, `features/skill/fork.feature`, `features/skill/aliases.feature`, `features/hook/prompt-expansion.feature`, `features/slash-command/model-runs.feature`, `features/step_definitions/skill/fork.steps.ts`, `features/step_definitions/slash-command/frontmatter.steps.ts`, `features/step_definitions/session.steps.ts`, `features/step_definitions/model.steps.ts:529-545`, `features/lib/scripted-model/rpc-turn.ts:61-91`.
- The local probe of Pi's `parseFrontmatter` on the probe's values (this session).

### Secondary (MEDIUM confidence)

- `08-UPSTREAM-PROBE.md` (Claude Code 2.1.348: `[probe]`, `[binary-read]`, `[docs]` tags as recorded there).
- `06-CONTEXT.md` R7, `06-01-SUMMARY.md`, `06-07-SUMMARY.md` (what print and JSON mode show).
- `docs/research/parity-gaps/skills-commands.md:217-225,307-312` (SKILL-03 / CMD-03, CMD-08).

### Tertiary (LOW confidence)

- None used for a recommendation.

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH. No new dependency; versions read from `package.json` files this session.
- Architecture: HIGH. The order and the short-circuit are read in Pi's code and in `index.ts`; the early-handler pattern already exists (D-RG5-03).
- Pitfalls: HIGH for 1, 2, 4, 5, 7, 8, 9 (read); MEDIUM for 3 (Pi's code read, not run), 6 and 10 (judgment).

**Research date:** 2026-12-19
**Valid until:** 2027-01-18, or the next Pi floor raise, or a change to the `input` registrations in `index.ts`.
