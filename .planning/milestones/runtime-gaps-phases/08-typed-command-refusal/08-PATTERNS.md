# Phase 8: Typed Command Refusal - Pattern Map

**Mapped:** 2026-12-19 (HEAD `8e188c6b`)
**Files analyzed:** 4 new source or test files, 2 new feature files, 1 new doc, about 20 changed files
**Analogs found:** 7 / 7 new files

All paths are relative to the repository root. `<EXT>` is `extensions/pi-claude-marketplace`. Every analog named here is a tracked file.

Settled choices this map follows (orchestrator):

1. Own custom type `claude-typed-refusal`. The renderer and the post helper are generalized out of `<EXT>/edge/fork-output.ts`, not copied (`fallow dupes`).
2. A refusal typed during a run is posted at once with `triggerTurn: false`. No queue, no `deliverAs`.
3. No print-mode notice. No new notification kind.
4. The shared plugin name table decides (`PluginNames.notUserInvocable`). No direct read of the staged file.
5. A `/skill:` line is named as typed, without its slash (`skill:demo-quiet`).
6. No special case in a pi-subagents child.
7. One combined scenario per kind: refused when typed, then run by the model.

## File Classification

### New files

| New file | Role | Data flow | Closest analog | Match |
|----------|------|-----------|----------------|-------|
| `<EXT>/domain/user-invocable.ts` | domain rule plus fixed text | transform (pure) | `<EXT>/domain/run-settings.ts` (header, `unknown` narrowing) and `forkBackgroundLine` in `<EXT>/domain/fork-plan.ts:87-92` (fixed upstream text) | exact |
| `test/domain/user-invocable.test.ts` | unit test, value table | table-driven | `test/domain/run-settings.test.ts:1-60` | exact |
| `<EXT>/edge/typed-refusal.ts` | edge Pi handler (`input`, renderer) | event-driven, request-response | `registerRunSettingsEarly` in `<EXT>/edge/run-settings.ts:110-130` (early `input` handler) and the `input` handler of `<EXT>/edge/skill-aliases.ts:285-323` (token, source, table, error path) | exact |
| `test/edge/typed-refusal.test.ts` | unit test, strict mocks | | `registerEarly` in `test/edge/run-settings.test.ts:195-229`, `expectPost` in `test/edge/fork-output.test.ts:107-121` | exact |
| `features/skill/typed-refusal.feature` | behavioral scenarios | | `features/skill/fork.feature:7-41` (no model call, then next call holds the message) | exact |
| `features/slash-command/typed-refusal.feature` | behavioral scenarios | | `features/slash-command/fork.feature` (same shape for commands) | exact |
| `docs/research/claude-user-invocable.md` | evidence doc (copy of `08-UPSTREAM-PROBE.md`) | | `docs/research/claude-skill-model.md:1-20` | exact |

### Changed files

| File | Role | What changes | Pattern source |
|------|------|--------------|----------------|
| `<EXT>/orchestrators/skill-alias-state.ts` | orchestrator table | `EntryClaim.userInvocable`; `PluginNames.notUserInvocable`; exported Pi-name helper of a `PluginAliasTarget` | itself: `EntryClaim` 182-186, `entryClaim` 222-236, `PluginNames` 352-372, `loadPluginNames` 375-408 |
| `<EXT>/orchestrators/typed-expansion.ts` | orchestrator resolver | `createTypedRefusalResolver(pi, names)` on the same private precedence | itself: `SLASH_TOKEN` 31, `loadNames` 101-111, `namedExpansion` 114-135, `createTypedExpansionResolver` 141-165 |
| `<EXT>/edge/fork-output.ts` | edge message path | `postForkMessage` becomes exported `postTypedMessage(pi, customType, message)`; the renderer `(message) => new Text(shownResult(message))` is exported | itself: 33-34, 53-71, 183-212 |
| `<EXT>/edge/skill-aliases.ts` | edge menu provider | `aliasProvider` filters the alias entries by `notUserInvocable` | itself: 89-122 |
| `<EXT>/index.ts` | entry | register the refusal after `pluginNames` (198) and before `registerRunSettingsEarly` (203) | itself: 195-203 (D-RG5-03 comment form) |
| `<EXT>/domain/invocation-frontmatter.ts` | domain comment | lines 66-68 name D-RG8-01 instead of D-CF1-09 | |
| `test/index.test.ts` | unit, strict mocks | new `registerMessageRenderer("claude-typed-refusal", ...)` and `pi.on("input", ...)` expectations, declared before "run settings input" (451) | itself: 445-455, 625-637, header 14-23 |
| `test/edge/fork-output.test.ts` | unit | `postTypedMessage` and the exported renderer; existing `expectPost` (107-121) stays | itself |
| `test/orchestrators/typed-expansion.test.ts` | unit | refusal resolver cases; `NAMES` literal (40-49) gains the member | itself: `piWith` 52-58, `contextReading` 61-71, `cacheOf` 74 |
| `test/orchestrators/skill-alias-state.test.ts` | unit | `userInvocable` per claim, `notUserInvocable` set; `namesWith` literal (1058-1065) | itself: 1212-1250 (`dependencies(...)`, `recordedSkill`) |
| `test/edge/skill-aliases.test.ts` | unit | menu filter case; `aliasCache` literal (66-74) | itself: 2046 ("alias suggestions follow Pi's own items...") |
| `test/edge/skill-read.test.ts` | unit | `PluginNames` literals at 501 and 828 gain the member | |
| `test/orchestrators/run-settings/tool-call-doubles.ts` | shared test double | `namesOf` literal (150-165) gains the member | |
| `features/step_definitions/skill/frontmatter.steps.ts` (recommended home) | steps | `Then the turn calls no model and posts one refusal message with this content:` | `features/step_definitions/skill/fork.steps.ts:55-64, 166-180` |
| `features/step_definitions/model.steps.ts` | steps | run-open `When` that expects disposition `handled` | itself: `promptAndActWhileToolRuns` 461-476, steer step 529-545 |
| `features/skill/frontmatter.feature`, `features/slash-command/frontmatter.feature` | scenarios | replace the "runs" scenarios, retitle the "listed" ones | see "Pinned old behavior" |
| `features/skill/aliases.feature`, `features/slash-command/aliases.feature` | scenarios | menu leaves out a refused alias | `features/skill/aliases.feature:255-271`, `features/slash-command/aliases.feature:130-145` |
| `features/skill/model-reads.feature`, `features/slash-command/model-runs.feature` | scenarios | combined "refused when typed, run by the model" (choice 7) | existing scenarios there |
| `.planning/PROJECT.md`, `.planning/REQUIREMENTS.md`, `docs/skills-commands-compatibility.md`, `docs/hooks-compatibility.md`, parity and competitive docs | records | amendments and new rows | see "Records" |

## Pattern Assignments

### `<EXT>/domain/user-invocable.ts` (domain, pure transform)

**Analog:** `<EXT>/domain/run-settings.ts` and `<EXT>/domain/fork-plan.ts`.

Header form (`domain/run-settings.ts:1-7`): path line, blank comment line, then the IDs.
```ts
// domain/run-settings.ts
//
// FMRUN-01 / D-RG5-02: the settings that a skill or command's frontmatter
// gives the run it starts. ...
```
Use `// domain/user-invocable.ts` and cite FMRUN-07, D-RG8-01, D-RG8-03.

Fixed upstream text, one parameter, explicit return type (`domain/fork-plan.ts:87-92`):
```ts
/**
 * D-RG6-02: Claude Code's line that names a background fork's run, with
 * pi-subagents' async id of the run in place of Claude Code's agent id.
 */
export function forkBackgroundLine(asyncId: string): string {
  return `Running in the background as ${asyncId}`;
}
```
`userInvocableRefusal(typedName)` follows this exactly, with the text from D-RG8-01.

The rule: take RESEARCH Q3's `spellsTrue` (private) and `isUserInvocable` (exported). Imports: none. The module is pure and imports neither `platform/` nor `shared/`.

Traps (RESEARCH Q3, Pitfall 7): do not reuse `setValue` (`domain/invocation-frontmatter.ts:53-56`) or `WAITING_BACKGROUND_VALUES` (`domain/fork-plan.ts:30`). Test the key with `Object.hasOwn`, as `test/domain/run-settings.test.ts:45-60` shows that an inherited key and a `__proto__` key must not count.

Fallow: `isUserInvocable` lands with its first caller (`entryClaim`, plan 1). `userInvocableRefusal` lands with the edge handler (plan 2). An export with no production caller fails `fallow dead-code`.

---

### `test/domain/user-invocable.test.ts` (unit, value table)

**Analog:** `test/domain/run-settings.test.ts:1-44`.

One `test` per row from a `for ... of [...] as const` table, AAA comments, title with the decision ID and the value:
```ts
for (const { raw, effort } of [
  { raw: "low", effort: "low" },
  { raw: "High", effort: "high" },
  ...
] as const) {
  test(`D-RG5-02: reads the effort ${JSON.stringify(raw)} as ${effort}`, () => {
    // act
    const settings = runSettingsOf({ name: "review", effort: raw });

    // assert
    assert.deepStrictEqual(settings, { effort, limits: [] });
  });
}
```
And the "frontmatter that only inherits a key / sets it under `__proto__`" table at lines 45-60.

Rows: the whole table of RESEARCH Q3. The research asks that each row be parsed from YAML by Pi's `parseFrontmatter` so the test sees real types. A test may import it from `<EXT>/platform/pi-api.ts` (tests already do: `test/bridges/commands/staged-command.test.ts`, `test/bridges/agents/frontmatter.test.ts`). The domain module itself must not.

Add one row for the text: `userInvocableRefusal("demo:quiet")` equals D-RG8-01's string.

---

### `<EXT>/edge/typed-refusal.ts` (edge, early `input` handler)

**Analog 1, registration and failure log:** `<EXT>/edge/run-settings.ts`.

`logFailure` (lines 31-34) logs the error class only (T: debug line with a path):
```ts
const CONTINUE: InputEventResult = { action: "continue" };

/** The debug line of a handler whose record threw: the event and the error class only. */
function logFailure(event: string, err: unknown): void {
  const kind = err instanceof Error ? err.name : typeof err;
  hookDebugLog(`${event} failed: ${kind}`, "run-settings");
}
```
The early `input` registration (lines 122-125):
```ts
  pi.on("input", (event) => {
    record.inputArrived(event.streamingBehavior !== undefined);
    return CONTINUE;
  });
```

**Analog 2, the source and table checks:** the alias handler, `<EXT>/edge/skill-aliases.ts:285-323`:
```ts
  pi.on("input", (event, ctx) => {
    if (event.source === "extension") {
      return { action: "continue" };
    }

    const token = /^\/(\S+)(?=\s|$)/.exec(event.text)?.[1];
    ...
    return names.get(ctx.cwd, ctx.isProjectTrusted()).then(
      ({ aliases }) => { ... },
      (err: unknown): InputEventResult => {
        hookDebugLog(`alias input skipped: ${errorMessage(err)}`, "skills");
        return { action: "continue" };
      },
    );
  });
```

**Shape to build** (RESEARCH Pattern 1): one exported `registerTypedRefusal(pi, resolve)`. It calls `pi.registerMessageRenderer("claude-typed-refusal", <exported renderer from fork-output.ts>)`, then `pi.on("input", ...)`:

- `source === "extension"`: `continue` (D-RG8-02).
- resolver throws: `logFailure`-style line, `continue` (NFR-2).
- no refusal: `continue`.
- refusal: `postTypedMessage(pi, "claude-typed-refusal", { typed: `/${typedName}`, text: userInvocableRefusal(typedName), status: "refused" })`, then `{ action: "handled" }`.

No `streamingBehavior` branch (choice 2). No `isSubagentChild` branch (choice 6). No notify (choice 3). The resolver does the reads; the handler takes it as a parameter (dependency injection, CONVENTIONS "Dependency injection over test-only seams"). Header: `// edge/typed-refusal.ts`, cite FMRUN-07, D-RG8-01, D-RG8-02, IL-2, NFR-2.

Imports, in the `import-x/order` groups of `edge/fork-output.ts:16-31`: domain, shared, sibling `./fork-output.ts`, then `import type` from `../orchestrators/typed-expansion.ts` and `../platform/pi-api.ts`. `edge` may import `domain`, `orchestrators`, `shared`, `platform` (`.fallowrc.json` boundaries).

---

### `<EXT>/edge/fork-output.ts` (generalize, no copy)

Today (lines 33-34, 53-71):
```ts
// The custom type of the message that holds a fork's result.
const FORK_RESULT_CUSTOM_TYPE = "claude-fork-result";
...
// Puts a fork's result into the conversation, under the typed line.
function postForkMessage(
  pi: ExtensionAPI,
  message: { readonly typed: string; readonly text: string; readonly status: string },
): void {
  try {
    pi.sendMessage(
      {
        customType: FORK_RESULT_CUSTOM_TYPE,
        content: `${message.typed}\n\n${message.text}`,
        display: true,
        details: { status: message.status },
      },
      { triggerTurn: false },
    );
  } catch (error) {
    hookDebugLog(`fork result not posted: ${errorMessage(error)}`, "fork");
  }
}
```
Change: add a `customType: string` parameter and export it as `postTypedMessage`. The debug line should stop saying "fork result" (for instance `typed message not posted: ...`); `test/edge/fork-output.test.ts:158-180` ("NFR-2: a post that throws ...") pins the line, so update it there. The two fork call sites (155, 163) pass `FORK_RESULT_CUSTOM_TYPE`.

Renderer (lines 205-208):
```ts
  pi.registerMessageRenderer(FORK_RESULT_CUSTOM_TYPE, (message: unknown) => {
    return new Text(shownResult(message));
  });
```
Export the arrow as a named function (for instance `typedMessageRenderer`) and use it in both registrations. `shownResult` (183-199) stays private; its `details` object check passes for `{ status: "refused" }`. Update the header comment (1-14) to say the message path serves the refusal too.

---

### `test/edge/typed-refusal.test.ts` (unit, strict mocks)

**Analog 1, capture the registered handler:** `test/edge/run-settings.test.ts:195-229` (`registerEarly`) and its `capturedListener` helper at line 108:
```ts
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const input = It.willCapture<Listener<InputEvent, InputEventResult>>("input");
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  registerRunSettingsEarly(pi, record, judge);
  return { pi, input: capturedListener(input, "input"), ... };
```
Add the renderer expectation as `test/edge/fork-output.test.ts:620-641` does (`pi.registerMessageRenderer("claude-fork-result", renderer)`), with `"claude-typed-refusal"`.

**Analog 2, the post expectation:** `expectPost` (`test/edge/fork-output.test.ts:107-121`):
```ts
function expectPost(pi: ExtensionAPI, content: string, status: string): void {
  when(() => {
    pi.sendMessage(
      { customType: "claude-fork-result", content, display: true, details: { status } },
      { triggerTurn: false },
    );
  })
    .thenReturn()
    .times(1);
}
```
**Analog 3, the debug line:** `captureDebugLog(t)` from `test/platform/debug-log-capture.ts`, as `fork-output.test.ts:158-160` uses it.

Event literal form: `test/edge/run-settings.test.ts:264-268` (`{ type: "input", text: "go", source: "rpc" }`).

Cases: extension source passes and calls no resolver; no refusal passes; refusal posts and answers `handled`, with and without `streamingBehavior` (same post, choice 2); resolver rejects (one debug line with the class only, `continue`). The resolver is a plain function double. The handler reads no home, so no `withHermeticHome` is needed. `verify(pi)` at the end of each case.

---

### `<EXT>/orchestrators/typed-expansion.ts` (add a refusal resolver)

Reuse the private parts, do not copy them. The SK-6 check and the token (lines 145-163):
```ts
  return async (text, ctx) => {
    const token = SLASH_TOKEN.exec(text)?.[1];
    if (token === undefined) {
      return undefined;
    }

    // SK-6: a command of another source, such as an extension's, keeps its name.
    const commands = pi.getCommands();
    if (
      commands.some(
        (command) =>
          command.name === token && command.source !== "prompt" && command.source !== "skill",
      )
    ) {
      return undefined;
    }

    const args = text.slice(token.length + 1).trim();
    return namedExpansion(token, args, commands, await loadNames(names, ctx));
  };
```
And the precedence `namedExpansion` (114-135): template, then non-`skill:` alias, then a listed skill. The refusal needs the same order but a Pi name, not an expansion. Two ways with no clone: (a) extract the token and SK-6 prefix into one private function that both factories call, and a private `piNameOf` (RESEARCH Pattern 2) beside `namedExpansion`; or (b) export one precedence function. The refusal factory returns `{ typedName: token }` when the Pi name is in `names.notUserInvocable`, else `undefined`.

Difference to keep: `loadNames` (101-111) swallows a table failure and resolves listed items. For the refusal, a table that cannot be loaded refuses nothing (the alias handler then continues the same way). A thrown `names.get` can stay inside `loadNames`; the edge handler's catch is for anything else.

The resolver type lives here (not in `bridges/hooks`), because the bridge never sees the refusal.

---

### `test/orchestrators/typed-expansion.test.ts`

Same file, same helpers: `piWith(commands)` (52-58) answers `getCommands()` once; `contextReading(reads)` (61-71); `cacheOf(pi, names)` (74); the table literal `NAMES` (40-49) gets `notUserInvocable`. Cases: template, `/skill:`, `<plugin>:<name>` alias, bare alias, command alias (typed name is the alias), SK-6 token, table load failure (refuses nothing), not in the set. Pattern of the SK-6 case: line 215.

---

### `<EXT>/orchestrators/skill-alias-state.ts` (table member)

`EntryClaim` (182-186):
```ts
interface EntryClaim {
  readonly entry: LoadedEntry;
  readonly names: readonly string[];
  readonly menu: AliasMenuText;
}
```
`entryClaim` (222-236), add `userInvocable` on both returns; an unreadable file stays invocable:
```ts
  try {
    frontmatter = parseFrontmatter(await dependencies.readFile(entry.file)).frontmatter;
  } catch (err) {
    hookDebugLog(`skill aliases skip ${entry.file}: ${errorMessage(err)}`, "skills");
    return { entry, names: [], menu: { description: undefined, argumentHint: undefined } };
  }

  return { entry, names: kind.names(entry, frontmatter), menu: menuText(frontmatter) };
```
`PluginNames` (352-372) gains a documented `readonly notUserInvocable: ReadonlySet<string>`, in the doc-comment style of the other members (D-ID first). `loadPluginNames` (395-407) builds it from `skillClaims` as `skill:${entry.name}` and from `commandClaims` as `entry.name`:
```ts
  return {
    aliases,
    skills: claudeNames(skillClaims),
    commands: new Set(commandClaims.map(({ entry }) => entry.name)),
    commandClaudeNames: claudeNames(commandClaims),
  };
```
`PluginAliasTarget` (94-96) is the input of the new exported helper (`aliasPiName(target)`: `skill:${generatedName}` or `name`). Its callers: the refusal resolver and `aliasProvider`.

Every `PluginNames` literal that must gain the member (typecheck fails otherwise, Pitfall 4):

| File | Line |
|------|------|
| `test/edge/skill-aliases.test.ts` | 66-74 (`aliasCache`) |
| `test/edge/skill-read.test.ts` | 501, 828 |
| `test/orchestrators/skill-alias-state.test.ts` | 1058-1065 (`namesWith`) |
| `test/orchestrators/typed-expansion.test.ts` | 40-49 (`NAMES`) |
| `test/orchestrators/run-settings/tool-call-doubles.ts` | 155-162 (`namesOf`); shared support, so `check:commit` runs every pair |

Unit form for the table: `test/orchestrators/skill-alias-state.test.ts:1212-1250`. It injects `dependencies({ [AGENT_DIR]: stateWith(...) }, { [file]: recordedSkill(name, aliases, frontmatterLines) })` and reads no real home; `readFile` is a double (line 118). A `user-invocable: false` line goes in the frontmatter lines argument.

---

### `<EXT>/edge/skill-aliases.ts` (menu filter)

`aliasProvider` (89-122), the table read:
```ts
      // A table that cannot be loaded adds no suggestion, so Pi's stay.
      try {
        const { aliases } = await names.get(ctx.cwd, ctx.isProjectTrusted());
        return appendAliasSuggestions(typed, suggestions, aliases.entries());
      } catch (err) {
```
Change only the argument: destructure `notUserInvocable` and pass the entries whose `aliasPiName(target)` is not in it (RESEARCH "The menu filter"). `appendAliasSuggestions` (58-87) already takes an `Iterable`. Keep the alias in `aliases`: the refusal needs it. Unit case beside `test/edge/skill-aliases.test.ts:2046`.

---

### `<EXT>/index.ts` (registration)

Insertion point (195-203):
```ts
  const pluginNames = createPluginNamesCache(pi, loadPluginNames);
  // FMRUN-02: one judge of the run's tool limits per extension load. Creating
  // it reads nothing from Pi. Its early refusal registers before the hooks
  // bridge, so no PreToolUse hook runs for a limited MCP call.
  const toolLimitJudge = createToolLimitJudge(pi, pluginNames, inheritedLimits);
  registerRunSettingsEarly(pi, runRecord, toolLimitJudge);
```
Register `registerTypedRefusal(pi, createTypedRefusalResolver(pi, pluginNames))` after line 198 and before line 203, with a comment in the same form: D-RG8-01, Pi runs input handlers in registration order and stops at `handled`, so no run setting, hook, alias, or command handler sees a refused line.

---

### `test/index.test.ts` (strict-mock registration list)

The header (lines 14-23) explains the rule: expectations under the same event name are consumed in declaration order. So the new `pi.on("input", ...)` expectation must be declared before "run settings input" (line 451), and the renderer expectation beside it:
```ts
  when(() => {
    pi.on("input", It.willCapture<EventListener<InputEvent>>("run settings input"));
  })
    .thenReturn()
    .times(1);
```
Renderer expectation form (lines 630-637):
```ts
  when(() => {
    pi.registerMessageRenderer(
      "claude-fork-result",
      It.willCapture<Parameters<ExtensionAPI["registerMessageRenderer"]>[1]>("fork result"),
    );
  })
    .thenReturn()
    .times(1);
```
Update the header count: it says the background update's `input` listener is the "THIRD `input` expectation", but at HEAD it is already the fifth (451, 492, 497, 563, 582). After this phase it is the sixth. A listener read by `.value` (701-710) is unaffected, because each capture has its own name.

---

## Scenario patterns

### The refusal message step (new)

**Analog:** `features/step_definitions/skill/fork.steps.ts`.

Record schema (55-64):
```ts
const FORK_RESULT_RECORD = Compile(
  Type.Object({
    type: Type.Literal("message_end"),
    message: Type.Object({
      role: Type.Literal("custom"),
      customType: Type.Literal("claude-fork-result"),
      content: Type.String(),
    }),
  }),
);
```
Step (166-180):
```ts
// D-RG6-02: the turn of a typed fork calls no model and posts one message.
Then(
  "the turn calls no model and posts one fork result message with this content:",
  function (this: ScenarioWorld, content: string) {
    const turn = this.requireTurn();
    const contents = turn.records.flatMap((record) =>
      FORK_RESULT_RECORD.Check(record) ? [record.message.content] : [],
    );
    assert.deepStrictEqual(
      { calls: modelCallsOf(turn.logs).length, contents },
      { calls: 0, contents: [content] },
    );
    this.markTurnCompared();
  },
);
```
New step `the turn calls no model and posts one refusal message with this content:` with `customType: Type.Literal("claude-typed-refusal")`. RESEARCH asks it also to assert that the turn has no `claude-plugin` entry (a D-RG7-03 warning or a usage error). The shape of that check: `features/step_definitions/hook/messages.steps.ts:42-55` (`entry.customType !== "claude-plugin"`).

Home: both the skill and the slash-command features use it. The fork step set the precedent (it lives under `skill/` and serves both kinds). Recommended: `features/step_definitions/skill/frontmatter.steps.ts`, because `user-invocable` is a frontmatter field. Follow `.agents/skills/cucumber/rules/layout.md:36-46`: no catch-all module.

Optional sibling: `the project has no file {string} after the refusal`, copy of `fork.steps.ts:258-263`:
```ts
Then(
  "the project has no file {string} after the fork",
  async function (this: ScenarioWorld, name: string) {
    await assert.rejects(readFile(path.join(this.tokens.projectDir, name)), { code: "ENOENT" });
  },
);
```

### The run-open `When` (new)

**Analog:** `features/step_definitions/model.steps.ts`. The helper (461-476) is private to that module, so the new step goes in the same file:
```ts
When(
  "the user prompts {string} and steers with {string} once the running tool has created {string}",
  async function (this: ScenarioWorld, text: string, steerText: string, marker: string) {
    await promptAndActWhileToolRuns(this, text, marker, async () => {
      const queued = await this.pi.request({
        type: "prompt",
        message: expandTokens(steerText, this.tokens),
        streamingBehavior: "steer",
      });
      assert.strictEqual(
        promptDisposition(queued.response),
        "queued",
        JSON.stringify(queued.response),
      );
    });
  },
);
```
The new step asserts `"handled"`. Its text must differ from the steer step's text.

Other existing steps the scenarios use: `the user prompts {string}` (`features/step_definitions/session.steps.ts:199-205`, an RPC prompt, `source: "rpc"`); `the model receives these calls:`; `the hooks record no runs` (`hook/runs.steps.ts:197`); `pi's model is {string}`, `pi's thinking level is {string}` (`model.steps.ts`).

### The menu steps

`features/step_definitions/slash-command/frontmatter.steps.ts:131-153`: `the user types the slash command prefix {string} in pi's terminal` and `pi's terminal menu offers these slash commands:`. `waitForMenu` (116-129) fails when no row is drawn (Pitfall 5): keep one matching row, such as a second skill (`quiet` and `quick` under `/demo:qu`) or Pi's own template row. Scenario analogs: `features/skill/aliases.feature:255-271`, `features/slash-command/aliases.feature:130-145`.

### New feature files

Title rule (`.agents/skills/cucumber/rules/layout.md:38`): `Feature: Skill typed refusal` is `features/skill/typed-refusal.feature`; `Feature: Slash command typed refusal` is `features/slash-command/typed-refusal.feature`. Each needs a short description. Run `npm run check:features` in the gate (it checks names).

### Pinned old behavior (at HEAD)

| File | Lines | Scenario | Action |
|------|-------|----------|--------|
| `features/skill/frontmatter.feature` | 309-326 | "A skill that is not user-invocable stays listed, because pi cannot hide a skill's slash command" | Keep; retitle: Pi's own row stays (D-RG8-04) |
| `features/skill/frontmatter.feature` | 328-350 | "A skill that is not user-invocable runs on its slash command, ..." (`When the user prompts "/skill:demo-quiet"`, body in call 1) | Replace: refused, no model call, refusal message |
| `features/slash-command/frontmatter.feature` | 116-137 | "A command that is not user-invocable is still listed, because pi cannot hide a template" | Keep; retitle |
| `features/slash-command/frontmatter.feature` | 139-165 | "A command that is not user-invocable runs when the user types it" | Replace: refused |
| `features/skill/frontmatter.feature` | 104-125 (field at 115) | install lists the field among honored fields | Unchanged |
| `features/slash-command/frontmatter.feature` | 90-114 (field at 101) | same | Unchanged |

## Records

### Evidence page

**Analog:** `docs/research/claude-skill-model.md:1-20`: a title `# Claude Code <topic> -- evidence`, one purpose paragraph, then `## Source` with the Claude Code version (2.1.348), the Pi version (1.9.1), the probe runs and date, the method skill, the tag legend, and the placeholder rule. Then the probe's sections from `08-UPSTREAM-PROBE.md`, with repository paths and placeholders only.

### PROJECT.md rows

Rows to amend (at HEAD): D-CF1-09 (`.planning/PROJECT.md:2477`), D-CF2-09 (`:2494`, its `user-invocable` half), D-CF3-02 (`:2534`). Amendment wording analog, inside the decision cell (`:2473`, D-CF1-05):
```text
Amended by D-RG7-07 (runtime-gaps, Phase 7, settled autonomously 2026-12-18, pending the maintainer's review): `model` applies when the user types the skill or command ...
```
New rows D-RG8-01 to D-RG8-05 go after D-RG7-07 (`:2903`), in the form of D-RG7-01 (`:2897`): bold ID with `(runtime-gaps, Phase 8, settled autonomously, pending the maintainer's review)`, then the decision, rationale cell, and status cell. Footer: a new `_Last updated: ..._` line after `:3278`, in the form of `:3276`. D-RG8-01 removes a divergence, so no constraint gains an ID.

### Docs that pin the old behavior

`docs/skills-commands-compatibility.md:100` and `:397` (RESEARCH Q9 gives the rest: the alias section 23-29, `docs/hooks-compatibility.md:219-258`, the parity and competitive pages). `<EXT>/domain/invocation-frontmatter.ts:66-68` comment.

## Shared Patterns

### Early handler before what it must stop
**Source:** `<EXT>/index.ts:199-203` (the D-RG5-03 early `tool_call` judge) and Pi's `handled` short-circuit.
**Apply to:** `edge/typed-refusal.ts`, `index.ts`.

### Error path (NFR-2)
**Source:** `logFailure` in `<EXT>/edge/run-settings.ts:31-34` (class only) and the `try`/`hookDebugLog` in `postForkMessage` (`edge/fork-output.ts:58-70`).
**Apply to:** the refusal handler and `postTypedMessage`. Nothing throws past a Pi handler.

### Strict mocks
**Source:** `mock<ExtensionAPI>({ exactParams: true, name: "extension API" })`, `when(...).times(1)`, `verify(pi)` (`test/edge/fork-output.test.ts:45-47, 123-137`).
**Apply to:** every new or changed edge and orchestrator test.

### One table, two readers
**Source:** `createPluginNamesCache` (`<EXT>/orchestrators/skill-alias-state.ts:422-451`), shared at `<EXT>/index.ts:195-198`.
**Apply to:** the refusal resolver and `aliasProvider` both read `notUserInvocable`, so the menu and the refusal agree.

## No Analog Found

None. Every new file has an exact analog.

## Metadata

**Analog search scope:** `<EXT>/edge`, `<EXT>/orchestrators`, `<EXT>/domain`, `test/edge`, `test/orchestrators`, `test/domain`, `test/index.test.ts`, `features/step_definitions`, `features/skill`, `features/slash-command`, `docs/research`, `.planning/PROJECT.md`, `.agents/skills/cucumber/rules/layout.md`.
**Files scanned:** about 25.
**Pattern extraction date:** 2026-12-19.
