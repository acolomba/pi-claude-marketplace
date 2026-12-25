# Phase 7: Skill and Command Model - Pattern Map

**Mapped:** 2026-12-18 (HEAD `990a920a`)
**Files analyzed:** 7 new, about 20 changed
**Analogs found:** 7 / 7 new files

All paths are relative to the repository root. `<EXT>` is `extensions/pi-claude-marketplace`. Every analog named here is a tracked file.

## File Classification

### New files

| New file | Role | Data flow | Closest analog | Match |
|----------|------|-----------|----------------|-------|
| `<EXT>/domain/claude-model.ts` | domain rule with a table | transform (pure) | `<EXT>/domain/run-settings.ts` (shape) and `<EXT>/domain/components/hooks/claude-model-names.ts` (table and fold); the table itself moves from `<EXT>/bridges/agents/convert.ts:69-79, 304-319` | exact |
| `test/domain/claude-model.test.ts` | unit test | table-driven | `test/domain/run-settings.test.ts` | exact |
| `<EXT>/shared/own-model-switch.ts` | shared factory (one object per load) | in-memory state | `createRunRecord` in `<EXT>/orchestrators/run-settings/run-record.ts` (closure factory, no module state) | role-match |
| `test/shared/own-model-switch.test.ts` | unit test | | `test/shared/own-key.test.ts` (small shared module test) | role-match |
| `<EXT>/edge/run-model.ts` | edge helper | request-response (ctx snapshot, notice) | `notifyForkInline` and `forkNoticeRun` in `<EXT>/edge/fork-output.ts:73-99` | exact |
| `test/edge/run-model.test.ts` | unit test with strict mocks | | `test/edge/fork-output.test.ts:226-258` (`expectDiagnostic`, `strictPi`, `rpcNotice`) | exact |
| `features/skill/run-model.feature`, `features/slash-command/run-model.feature` | behavioral scenarios | | `features/skill/run-effort.feature`, `features/slash-command/run-effort.feature` | exact |
| `docs/research/claude-skill-model.md` | evidence doc (copy of 07-UPSTREAM-PROBE) | | `docs/research/claude-forked-skills.md` (header and Source section) | exact |

### Changed files

| File | Role | What changes | Pattern source |
|------|------|--------------|----------------|
| `<EXT>/domain/run-settings.ts` | domain | `model: string \| undefined` in `RunSettings`; `runSettingsOf` returns settings when any of three is set | itself, lines 44-54 |
| `<EXT>/bridges/agents/convert.ts` | bridge | imports `MODEL_MAP`, `aliasModel`, `fullModelId`, `LONG_CONTEXT_SUFFIX` from `domain/claude-model.ts`; keeps `INHERIT_MODEL_VALUE`, `mapModel` | |
| `<EXT>/orchestrators/run-settings/run-record.ts` | orchestrator | private `typedStart`, async `messageStarted`/`runStarting`/`settle`/`sessionStarted`, `setModel` in the `Pick`, mark option; `start` never reads `settings.model` (R7) | itself; RESEARCH Pattern 1 and "The guarded switch" |
| `<EXT>/orchestrators/run-settings/run-entry.ts` | orchestrator schema | optional `restoreModel`, `model` on the open entry | itself, lines 22-38 |
| `<EXT>/edge/run-settings.ts` | edge handlers | async handlers; `settle(ctx.model)`; heal lookup | itself (`logFailure` lines 31-34) |
| `<EXT>/edge/skill-aliases.ts`, `<EXT>/edge/command-invocation.ts` | edge | resolve at the typed start, warn, pass target to `record.expect` and to the fork | `edge/run-model.ts` |
| `<EXT>/edge/skill-read.ts`, `<EXT>/edge/command-tool.ts` | edge | resolve only for a model-started fork | same |
| `<EXT>/orchestrators/fork/run-fork.ts` | orchestrator | `ForkStart.model`; `childDefinition` spreads `model` after `thinking` (lines 253-263) | RESEARCH "The fork definition" |
| `<EXT>/bridges/hooks/model-switch.ts`, `<EXT>/bridges/hooks/event-router.ts` | bridge | skip a marked switch in `modelSelectHandlerFor` before `startModelSwitchHooks`, so `runtime.clearModelSwitch()` (line 199) never runs for our own switch | itself, lines 254-273 |
| `<EXT>/index.ts` | entry | make one mark per load, pass it to `createRunRecord` and `registerHooksBridge` (R11) | |
| `<EXT>/domain/invocation-frontmatter.ts` | domain | `model` leaves `UNHONORED_FIELDS` (lines 14-21) | |
| `<EXT>/bridges/commands/staged-command.ts` | bridge | stage the map's `model`; delete `frontmatterWithManifestModel` (R10) | `stagedFrontmatter` lines 192-209 |
| `features/lib/scripted-model/extension.ts` | harness | log `model` in `ModelCall`; second faux provider, optionally keyless | itself, lines 381-468 |
| `features/lib/subagent-launch-stand-in.ts` | harness | log the registered definition's `model` | itself |
| `features/step_definitions/model.steps.ts` | steps | "the model calls run on these models:", "pi's model is {string}" | itself, lines 605-628 |
| `features/skill/fork.feature`, `features/slash-command/fork.feature`, `features/hook/model-switch.feature`, frontmatter and manifest-forms features | scenarios | new and updated pins | `features/skill/fork.feature:313-342` |

## Pattern Assignments

### `<EXT>/domain/claude-model.ts` (domain, pure transform)

**Analog:** `<EXT>/domain/run-settings.ts`

File header: path line, blank comment line, then the decision IDs the module implements (lines 1-6):
```ts
// domain/run-settings.ts
//
// FMRUN-01 / D-RG5-02: the settings that a skill or command's frontmatter
// gives the run it starts. A value that does not parse gives no setting, so
// the session keeps its own. ...
```
Use `// domain/claude-model.ts` and cite D-RG7-02, D-RG7-03, R1, R6, FMRUN-05.

Imports: `domain/` may import only `shared/` and other `domain/` modules. Value imports first, a blank line, then `import type` (lines 8-11). Import `canonicalModelName` from `./components/hooks/claude-model-names.ts` (exported at line 118). Do not import `platform/pi-api.ts`: the snapshot is a structural `ModelRef { provider; id }`, so the module stays pure and the edge maps `ctx.model` and the registry lists onto it.

Exported interface plus a parse function with an explicit return type, `unknown` input narrowed with `typeof` (lines 13-38):
```ts
export function parseSkillEffort(raw: unknown): ClaudeEffort | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  const word = effortWord(raw);
  return CLAUDE_EFFORTS.find((effort) => effort === word);
}
```
`resolveClaudeModel(raw: unknown, snapshot): ModelChoice` follows the same form: early return for a non-string, then a lower-cased, trimmed word. Return a discriminated union (`kind: "none" | "model" | "unavailable"`, `reason: "unknown" | "no-key"`) as RESEARCH "The name rule" sketches.

Table style: the moved `MODEL_MAP` is a `ReadonlyMap<string, string>` constant (`convert.ts:69-76`). `claude-model-names.ts` shows how a table with a fold is documented: a header that says what the table pins (Claude Code 2.1.346, D-RG3-01) and how the fold behaves. Keep the rank as small named predicates so each function stays under cognitive complexity 15 (ESLint and fallow both count).

### `test/domain/claude-model.test.ts`

**Analog:** `test/domain/run-settings.test.ts` (lines 1-40)

```ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { runSettingsOf } from "../../extensions/pi-claude-marketplace/domain/run-settings.ts";

for (const { raw, effort } of [
  { raw: "low", effort: "low" },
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
Rules to copy: a `for ... of` table of cases, a title that starts with the decision ID and names the behavior, `// arrange`, `// act`, `// assert` comments, one `deepStrictEqual` of the whole result. Use a fixed snapshot built in the test (the research's columns A to E: anthropic only, openrouter plus anthropic, none, vercel, Bedrock with a region), not Pi's live catalog. Cover every row of the RESEARCH result table, `default` (R6), `[1m]`, `provider/id` exact with and without a key, and a match that only a keyless provider offers (`no-key`).

### `<EXT>/shared/own-model-switch.ts` (shared factory)

**Analog:** the closure factory `createRunRecord` in `<EXT>/orchestrators/run-settings/run-record.ts` (state lives in the closure; the returned object exposes arrow members). No module-level variable (ARCHITECTURE "Global state: None at the module level", R11).

Shape (RESEARCH Pattern 3):
```ts
export interface OwnModelSwitches {
  readonly begin: (model: { readonly provider: string; readonly id: string }) => void;
  readonly end: () => void;
  readonly isOwn: (model: { readonly provider: string; readonly id: string }) => boolean;
}
export function createOwnModelSwitches(): OwnModelSwitches { /* one slot holding the target (R5) */ }
```
`shared/` imports nothing internal. Use a structural model type, not Pi's type, because `shared/` may not import `platform/`.

Test (`test/shared/own-model-switch.test.ts`): plain `node:test` cases, no doubles. Cases that discriminate: `isOwn` is false before `begin`; true for the target only (same provider, other id is false; R5); false after `end`; two factories do not share state.

### `<EXT>/edge/run-model.ts` (edge helper: snapshot, resolve, warn)

**Analog:** `<EXT>/edge/fork-output.ts`

Imports (lines 16-31): node builtins, then packages, then `../domain`, `../shared` values, then sibling, then type imports last:
```ts
import { randomUUID } from "node:crypto";

import { hookDebugLog } from "../shared/debug-log.ts";
import { notifyDiagnostic } from "../shared/notification-dispatch.ts";
import { openNotificationRun } from "../shared/notification-run.ts";

import type { ExtensionAPI, ExtensionContext } from "../platform/pi-api.ts";
import type { NotificationRun } from "../shared/notification-run.ts";
```

The notice run and the diagnostic (lines 73-99), which R12 says to reuse:
```ts
function forkNoticeRun(pi: ExtensionAPI, subject: ForkSubject, createInvocationId: () => string): NotificationRun {
  return openNotificationRun(pi, {
    kind: "command",
    commandId: subject.commandId,
    invocationId: createInvocationId(),
  });
}

export function notifyForkInline(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  subject: ForkSubject,
  reason: "not-loaded" | "child",
  createInvocationId: () => string = randomUUID,
): void {
  const run = forkNoticeRun(pi, subject, createInvocationId);
  const what = subject.kind === "skill" ? "The skill" : "The command";
  notifyDiagnostic(ctx, run, `${what} ${subject.shown} ran in this session, not in a child.`, [
    INLINE_LINES[reason],
  ]);
}
```
Reuse `ForkSubject` (`kind`, `shown`, `commandId`, lines 37-43) as the subject type, or import it as a type from `./fork-output.ts`. The defaulted last parameter `createInvocationId = randomUUID` is the injection point the tests use. Keep the reason lines in a `Readonly<Record<Reason, string>>` table as `INLINE_LINES` (lines 48-51) does. The header text is R12's: `The skill /skill:demo-review runs on this session's model.`; the line is `pi has no model named "banana".` or `No provider with a key offers the model "opus".`

Quoting the value (R12): copy the rule of `shownValue` in `<EXT>/domain/invocation-frontmatter.ts:22-41` (JSON-quote, cut to 64 characters with `...` inside the quotes, `showHiddenCharacters`). It is private there today. Either export a small helper from `domain/` (edge may import domain) or move it; do not copy it, because `fallow dupes` fails on every clone group.

Error handling: NFR-2. Every Pi read (`ctx.modelRegistry.getAll()`, `getAvailable()`) and the notify are inside a try/catch that logs with `hookDebugLog(..., "run-settings")` and the error class only, as `postForkMessage` does (lines 58-70) and `logFailure` in `edge/run-settings.ts:31-34`:
```ts
function logFailure(event: string, err: unknown): void {
  const kind = err instanceof Error ? err.name : typeof err;
  hookDebugLog(`${event} failed: ${kind}`, "run-settings");
}
```

### `test/edge/run-model.test.ts`

**Analog:** `test/edge/fork-output.test.ts` (imports lines 1-20; case at 226-258)

```ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { captureDebugLog } from "../platform/debug-log-capture.ts";
```
The case shape: strict mocks for `pi` and `ctx`, an `expectDiagnostic(pi, kind, header, line)` helper that records the one expected notice, the defaulted id factory passed as `() => "invocation-1"`, then `verify(pi); verify(ctx);`. Look at that file's `strictPi`, `rpcNotice`, and `expectDiagnostic` helpers before writing new ones. Cases: `none` warns nothing and returns no target; `unknown` and `no-key` each warn once with their line; a 100-character value is cut; a thrown registry read gives one debug line (use `captureDebugLog`) and no throw.

### `features/skill/run-model.feature`, `features/slash-command/run-model.feature`

**Analog:** `features/skill/run-effort.feature` (lines 1-35) and `features/slash-command/run-effort.feature`

Feature description: one paragraph that names what the feature protects and the stand-ins ("A local marketplace and a scripted model ... stand in for published and real ones."). Scenario skeleton (run-effort lines 7-35):
```gherkin
  Scenario: A typed skill with an effort runs each model call of its run at that thinking level
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      ...
    When the user prompts "/skill:demo-review"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
```
The model scenarios replace the last step with "the model calls run on these models:" (`| call | model |`, values such as `faux/claude-haiku-5-5`) and add a second prompt that runs on `faux/faux-1`. The extra model comes from the existing extra-models step (`EXTRA_MODEL_COLUMNS`, `extraModelsOf` in `model.steps.ts:86-120`).

The warning scenario reads the notice with the existing step (`features/skill/fork.feature:70-72`):
```gherkin
    Then the turn reports this warning diagnostic:
      | header | The skill /skill:demo-fork ran in this session, not in a child. |
      | line   | pi-subagents did not answer.                                    |
```

The fork model scenario copies `features/skill/fork.feature:313-342` ("A typed skill that forks with an effort runs its child at that thinking level": `pi runs with a scripted model that reasons and these companions:` with `pi-subagents`, `background: false`).

### `features/step_definitions/model.steps.ts` (new steps)

**Analog:** the same file, lines 605-628:
```ts
// FMRUN-01: one row per call of the last turn, numbered as the calls step
// numbers them, with the thinking level Pi sent the model for that call.
Then(
  "the model calls run at these thinking levels:",
  function (this: ScenarioWorld, table: DataTable) {
    const rows = modelCallsOf(this.requireTurn().logs).map(({ index, thinkingLevel }) => [
      String(index + 1),
      thinkingLevel,
    ]);
    assert.deepStrictEqual([["call", "thinking level"], ...rows], table.raw());
    this.markTurnCompared();
  },
);

Then("pi's thinking level is {string}", async function (this: ScenarioWorld, level: string) {
  const { response } = await this.pi.request({ type: "get_state" });
  assert.deepStrictEqual(
    { success: response.success, thinkingLevel: (response.data as { readonly thinkingLevel?: string }).thinkingLevel },
    { success: true, thinkingLevel: level },
  );
});
```
"the model calls run on these models:" copies the first (whole-table compare, header row included, `markTurnCompared`). "pi's model is {string}" copies the second and reads `data.model.provider` and `data.model.id`.

### `features/lib/scripted-model/extension.ts` (harness)

Itself: `ModelCall` at lines 389-396 gains `model`; the player at 435-438 takes the fourth argument (RESEARCH "Harness: log the model of each call"). A second provider registers a second `createFauxCore({ provider, models })` beside line 430 and a second `pi.registerProvider` beside 447-468. Harness modules are tested in `test/architecture/` (cucumber skill), not by a source pair.

### `docs/research/claude-skill-model.md`

**Analog:** `docs/research/claude-forked-skills.md` lines 1-14: a title "Claude Code ... -- evidence", one paragraph that says what the file records and where the extension follows it (with the decision IDs and a link to `docs/skills-commands-compatibility.md`), then `## Source` with the Claude Code, Pi, and pi-subagents versions, the runs, and the tag legend (`[docs]`, ...). Markdown is formatted by mdformat, not Prettier.

## Shared Patterns

### Notification output (IL-2)
**Source:** `<EXT>/shared/notification-dispatch.ts` `notifyDiagnostic` (lines 392-403; severity `warning` from `notification-resolve.ts:651`). **Apply to:** `edge/run-model.ts` only. No new raw kind (R12). The record, the fork runner, and the domain module never notify.

### Debug log and NFR-2
**Source:** `<EXT>/edge/run-settings.ts:31-34` (`logFailure`) and `<EXT>/edge/fork-output.ts:58-70`. **Apply to:** every new `await pi.setModel` (in `run-record.ts`), every registry read (in `edge/run-model.ts`), every async handler in `edge/run-settings.ts`. Log the error class, not the plugin's text.

### Session entry
**Source:** `<EXT>/orchestrators/run-settings/run-entry.ts:22-40`. typebox `Type.Object(..., { additionalProperties: false })` compiled once with `Compile`; add `MODEL = Type.Object({ provider: Type.String(), id: Type.String() }, { additionalProperties: false })` as `Type.Optional` fields on the open arm. Only the last entry counts (`lastRunSettingsEntry`, lines 56-64). The `pi.appendEntry` call keeps its existing disable comment in `run-record.ts:141-144`.

### Hooks skip point
**Source:** `<EXT>/bridges/hooks/model-switch.ts:254-273`. The skip goes in the returned handler, after the generation check and before `startModelSwitchHooks`, because `startSwitchRun` empties the slot first (line 199). Pass the mark through the existing `options: ModelSwitchOptions` parameter, not a module variable.

### Layering
`domain/` imports `shared/` only; `shared/` imports nothing internal; `edge/` may import domain, orchestrators, shared, platform; Pi types only through `platform/pi-api.ts`. The new orchestrator code names no git surface (NFR-5 BLOCK F).

## Rules each new file must follow

**TypeScript source** (`.agents/skills/typescript-style`, CONVENTIONS.md):
- `kebab-case.ts`; named exports only; exported functions declare return types.
- Import groups builtin, external, internal/parent, sibling, then `import type` last, a blank line between groups, alphabetical.
- Comments cite decision and requirement IDs (D-RG7-0x, FMRUN-05, R-numbers as recorded in PROJECT.md rows), never phase or plan numbers; no comment on trivial code.
- Cognitive complexity at most 15 (ESLint and fallow, both); `curly: all`; blank line after each block; no nested conditional expression.
- No `!` and no `as` assertion without a valid reason (BLOCKER in review).

**Unit tests** (`.agents/skills/typescript-unit-tests`):
- One test file per source file at the same relative path under `test/` (`test/domain/claude-model.test.ts`, `test/shared/own-model-switch.test.ts`, `test/edge/run-model.test.ts`); 100% direct coverage of the paired source.
- `node:test`, `node:assert/strict`, `strong-mock` for strict interaction mocks, `t.mock` for the rest; no other library.
- Each case must fail for a plausible wrong implementation: compare whole results, not a part.
- Inject collaborators as parameters (`createInvocationId`, the mark, the `pi` pick); no test-only seam in the module.
- Any test that touches a home directory uses the hermetic home helper; never the real `~/.pi/agent`.

**Behavioral tests** (`.agents/skills/cucumber`):
- A user-visible change ships a scenario that fails without it (AGENTS.md "Behavioral tests").
- Feature files live under the component directory (`features/skill/`, `features/slash-command/`, `features/hook/`), named for the behavior (`run-model.feature`, as `run-effort.feature`).
- Scenario titles state the behavior; tables list every row of the result (no sample); a reader understands the scenario without opening a step.
- Reuse existing steps; a new step goes in the step module that owns its topic (`model.steps.ts`), and `npm run check:features` fails on an unused, undefined, or ambiguous step.
- Stand-ins only (faux provider, local marketplace, subagent stand-in); no network, no real account. Every scenario passes under both the `adapter` and the `builtin` profile.

## No Analog Found

None. The keyless second provider in the scripted-model harness has no precedent in the harness; RESEARCH Q3 item 2 gives the approach (`apiKey` names an unset variable).

## Metadata

**Analog search scope:** `<EXT>/domain`, `<EXT>/shared`, `<EXT>/edge`, `<EXT>/orchestrators/run-settings`, `<EXT>/bridges/hooks`, `test/domain`, `test/edge`, `features/skill`, `features/step_definitions`, `docs/research`
**Files read:** 14
