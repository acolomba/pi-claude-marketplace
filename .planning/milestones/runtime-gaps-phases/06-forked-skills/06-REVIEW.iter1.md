---
phase: 06-forked-skills
reviewed: 2026-12-18T18:42:30Z
depth: standard
files_reviewed: 111
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/commands/stage.ts
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - extensions/pi-claude-marketplace/bridges/commands/types.ts
  - extensions/pi-claude-marketplace/bridges/hooks/index.ts
  - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/bridges/skills/types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts
  - extensions/pi-claude-marketplace/domain/fork-agent.ts
  - extensions/pi-claude-marketplace/domain/fork-plan.ts
  - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
  - extensions/pi-claude-marketplace/edge/command-invocation.ts
  - extensions/pi-claude-marketplace/edge/command-tool.ts
  - extensions/pi-claude-marketplace/edge/fork-output.ts
  - extensions/pi-claude-marketplace/edge/fork-wait-ui.ts
  - extensions/pi-claude-marketplace/edge/run-settings.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/edge/skill-read.ts
  - extensions/pi-claude-marketplace/fork-child.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/platform/pi-api.ts
  - extensions/pi-claude-marketplace/platform/subagent-bus.ts
  - extensions/pi-claude-marketplace/platform/subagent-child.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - .fallowrc.json
  - features/lib/pi-rpc.ts
  - features/lib/real-subagent-child.ts
  - features/lib/subagent-launch-stand-in.ts
  - features/lib/upstream/subagents.ts
  - features/lib/upstream/workflows.ts
  - features/step_definitions/companion.steps.ts
  - features/step_definitions/model.steps.ts
  - features/step_definitions/skill/fork.steps.ts
  - features/support/world.ts
  - features/skill/fork.feature
  - features/skill/frontmatter.feature
  - features/slash-command/fork.feature
  - features/slash-command/frontmatter.feature
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/compat-01-no-expansion.test.ts
  - test/architecture/hermetic-git-environment.test.ts
  - test/architecture/json-output-docs.test.ts
  - test/architecture/wire-schema.test.ts
  - test/bridges/commands/stage.test.ts
  - test/bridges/commands/staged-command.test.ts
  - test/bridges/commands/types.test.ts
  - test/bridges/hooks/observed-subagent.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/skills/stage.test.ts
  - test/bridges/skills/types.test.ts
  - test/domain/components/hooks/pi-subagents-need.test.ts
  - test/domain/fork-agent.test.ts
  - test/domain/fork-plan.test.ts
  - test/domain/invocation-frontmatter.test.ts
  - test/edge/command-invocation.test.ts
  - test/edge/command-tool.test.ts
  - test/edge/fork-output.test.ts
  - test/edge/fork-wait-ui.test.ts
  - test/edge/run-settings.test.ts
  - test/edge/skill-aliases.test.ts
  - test/edge/skill-read.test.ts
  - test/fork-child.test.ts
  - test/index.test.ts
  - test/orchestrators/command-invocation.test.ts
  - test/orchestrators/fork/fork-launch.test.ts
  - test/orchestrators/fork/plugin-agent.test.ts
  - test/orchestrators/fork/run-fork.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/skill-invocation.test.ts
  - test/persistence/state-io.test.ts
  - test/platform/subagent-bus-fake.ts
  - test/platform/subagent-bus.test.ts
  - test/platform/subagent-child.test.ts
  - test/shared/notification-dispatch.test.ts
  - test/shared/notification-grammar.test.ts
  - test/shared/notification-json.test.ts
  - test/shared/notification-resolve.test.ts
  - test/shared/notification-types.test.ts
  - test/shared/notification-wire.test.ts
  - docs/hooks-compatibility.md
  - docs/json-output.md
  - docs/output-catalog.md
  - docs/skills-commands-compatibility.md
findings:
  critical: 0
  warning: 3
  info: 4
  total: 7
  necessity: 0
status: issues_found
---

# Phase 06: Code Review Report

**Reviewed:** 2026-12-18T18:42:30Z
**Depth:** standard
**Files Reviewed:** 111
**Status:** issues_found

## Summary

I read every production and harness file of the phase in full. I read the tests, the feature files, and the four docs as far as the focus areas needed. I checked the pi-subagents 0.89.2 source under `node_modules/.cache/optional-peers/node_modules/pi-subagents/` and Pi's event bus (`dist/core/event-bus.js`) for each claim about upstream behavior. I verified everything by reading. I ran no npm script, test, or linter, because a full `npm run check` was running in this tree.

I found no Critical issue. The tool limits fail closed in both lanes in every path I traced:

- **Waiting lane.** A waiting child's `tool_call` refuses everything until `before_agent_start` reads its launch. A judge that throws refuses the call (`edge/run-settings.ts:49-74`). Removing the launch slot while the child runs leaves the child with the rules it already took, or with REFUSE_ALL if it had not started yet.
- **Background lane.** The child refuses every call until the whole extension sets the judged mark. A binding that does not parse refuses everything. The binding is size-checked before it is parsed.
- **Binding read.** pi-subagents applies the child env before `await openSession()` (child-session.js:590-600). A runner host never restores it. So reading the binding after an `await` in `index.ts` cannot miss it.
- **Spawn order.** `run-fork.ts` checks the entry, the shutdown, and the stop before it spawns. A completion that comes before the spawn reply is buffered. A reply with another request id is ignored.

The three Warnings are these:

- An update where one bridge fails can leave a stale `forkCount`. A stale count can hide the `{requires pi-subagents}` marker.
- A background spawn that a stop or a shutdown ends before pi-subagents replies leaves the reply listener on the bus for the life of the process.
- One sentence in the skills doc says the model can start a skill with `run_plugin_command`. It cannot.

The Info items are narrow robustness gaps that fail closed.

I read the necessity rubric (`.claude/gsd-core/references/necessity-review.md`) and found no necessity finding that meets its evidence rule. One example: the `catch` blocks around `events.emit` in `platform/subagent-bus.ts` cannot fire on Pi's current bus, because every handler is wrapped in a try/catch (`event-bus.js`). But the bus is another component's API, and its behavior can change across the open `>=1.9.1` peer range. So that is a judgment call, not a proven impossibility, and I did not report it.

The known and accepted items from 06-10-SUMMARY are not reported: the three fail-open paths, the typed wait with no time limit, no stop for a typed wait in RPC mode, the `Workflow` rule, and the async id without `@`.

## Warnings

### WR-01: An update in which one of the skills and commands commits fails keeps a stale fork count, which can hide the `{requires pi-subagents}` marker

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts:898-909`
**Issue:** `applyPerBridgeResources` rewrites `sRecord.forkCount` only when both the skills phase and the commands phase committed. Each bridge's names still move on their own (lines 890-896). So when one bridge commits and the other fails, the live files are a mix of the new and the old staging, but the count still describes the old one.

Concrete case:

1. Version A of a plugin has no forking skill or command, so its record has no `forkCount`.
2. Version B adds a command with `context: fork`.
3. During `plugin update`, the skills commit throws, but the commands commit succeeds.
4. `resources.prompts` now names the new forking command, and that command is live. But `forkCount` stays absent.

Then `list-installed-row.ts:67` calls `needsPiSubagents(..., record.forkCount ?? 0)`, and `info` reads `record.forkCount ?? 0` (`info.ts`, `composeRecordComponents`). Both see 0. With no agents and no subagent hooks, the row shows no `{requires pi-subagents}` marker, though the plugin now has a command that needs pi-subagents to fork. D-RG6-07 exists to show exactly that marker. It stays wrong until a later update or reinstall in which both bridges commit.

The opposite mix (the old version forked, and the bridge that dropped the fork committed) leaves too high a count. That only shows a marker too many, which is the safe direction.
**Fix:** Count per bridge, so that each bridge's share moves with its own names. For example, store `skillForkCount` and `commandForkCount`, or keep the old per-bridge share from the preflight record:

```ts
const skillForks = failedPhases.has("skills")
  ? previousSkillForks                      // from preflight.record
  : (handles.skills.result.forkCount ?? 0);
const commandForks = failedPhases.has("commands")
  ? previousCommandForks
  : (handles.commands.result.forkCount ?? 0);
const forkCount = skillForks + commandForks;
```

If the record must keep one field, a cheap safe rule is this: when one bridge failed, set `forkCount` to the larger of the old count and the committed bridge's new count, so the error stays in the over-count direction. Add an `update-swap.test.ts` case for "skills failed, commands committed with a new fork, old record had no count".

### WR-02: A background spawn that a stop or a shutdown ends before the reply leaves its reply listener on the bus

**File:** `extensions/pi-claude-marketplace/platform/subagent-bus.ts:480-508`, `extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts:557-562`
**Issue:** `spawnBackground` subscribes to `subagents:rpc:v1:reply:<requestId>`. It unsubscribes only when a valid reply comes or when the emit throws. In `launched`, the spawn promise goes into `race(noCancel, start.stop, ...)`. When the user presses Escape (or `ctx.signal` aborts on a read) or a `session_shutdown` comes before pi-subagents replies, `race` returns `STOPPED` or `SHUTDOWN`. `launched` then calls `release()` and returns. Nothing ever removes the reply listener.

- If pi-subagents never replies, the listener and the closure over `resolve` stay on `pi.events` for the life of the Pi process. This happens, for example, when the request is dropped, or when the RPC bridge is disposed at the reload that caused the shutdown. Each such fork adds one.
- If the reply comes later, the listener removes itself, but the reply resolves a promise that nobody awaits. The spawn request was already in pi-subagents' hands (`noCancel` withdraws nothing). So the run may still start after the user saw "stopped". `release()` has disposed the agent registration and closed the watch, so no `running` entry and no completion watch exists for that run.

The test at `test/orchestrators/fork/run-fork.test.ts:508-526` ("stop during the spawn wait") checks only that the completion listener is gone. It does not check the reply-channel listener, so the leak passes.
**Fix:** Give the spawn a way to end its subscription. Either return `{ reply: Promise<SpawnReply>, cancel(): void }` from `spawnBackground`, or let it take an `AbortSignal`. Then call `cancel` in `launched` when `reply.kind !== "launched"`:

```ts
const spawn = spawnBackground(events, request);
const reply = await race(spawn.cancel, start.stop, spawn.reply, noHooks);
if (reply.kind !== "launched") {
  spawn.cancel();          // unsubscribes the reply channel
  release();
  ...
}
```

Extend the run-fork test to assert `listenerCount(\`subagents:rpc:v1:reply:${requestId}\`) === 0` after a stop and after a shutdown.

### WR-03: The skills doc says the model can start a forked skill with `run_plugin_command`

**File:** `docs/skills-commands-compatibility.md:217`
**Issue:** The bullet reads "The model runs the command or skill with `run_plugin_command`." But `run_plugin_command` lists and expands only staged prompt templates: `listModelCommands` keeps only commands whose `source === "prompt"` (`orchestrators/command-invocation.ts`). The tool's fork path, `forked()` in `edge/command-tool.ts`, applies only to a staged command. A forked skill starts from a typed line or from a whole read of its staged `SKILL.md` (line 216) and from nothing else. A reader who follows line 217 expects a model tool call to fork a skill, but that tool cannot reach skills at all.
**Fix:** Change the bullet to "The model runs the command with `run_plugin_command`." If you want, add that a skill forks from the model only through a whole read of its `SKILL.md`.

## Info

### IN-01: `registrationOf` reads the registration answer with no guard against a throwing getter

**File:** `extensions/pi-claude-marketplace/platform/subagent-bus.ts:135-152`
**Issue:** The other readers of bus payloads (`runIdOf`, `isStartedOf`, `responseOf`, `updateOf`, `spawnReplyOf`, `completedRunOf`) catch a getter that throws. `registrationOf` reads `result.registration`, `registration.dispose`, `result.ok`, and `result.error` bare. Any extension on the bus can write `request.result`. If it writes an object with a throwing getter or a revoked Proxy, the throw leaves `registerRuntimeAgent` (line 180), and in the catch arm at line 172 as well. It then leaves `forks.run`.

This fails closed, because no child starts. The typed paths show a usage error, `run_plugin_command` gets a Pi tool error, and a read gets a failed tool result. But it breaks the module header's promise that every answer is checked.
**Fix:** Wrap the body of `registrationOf` in try/catch and return `{ kind: "no-owner" }` (or `refused` with the message) on a throw, as the other `*Of` readers do.

### IN-02: A shutdown that arrives while the start hooks run can lose to an answer that settled in the meantime

**File:** `extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts:411-413`
**Issue:** `race` awaits `opened()` (the SubagentStart hooks) before it calls `Promise.race([stopEnd.ended, answer, shutdown])`. A shutdown during `opened()` aborts the controller and calls `cancel`. If pi-subagents' cancelled response also settles `answer` before `opened()` returns, both promises are already settled when `Promise.race` runs, and the array order makes `answer` win. `delegated` then treats a shutdown as a normal end: it may run the StopFailure hooks and post a result after `session_shutdown`. This needs a shutdown and a response inside the hook window, so it is narrow.
**Fix:** Put `shutdown` (and `stopEnd.ended`) before `answer`, as `[shutdown, stopEnd.ended, answer]`. Or check `entry.controller.signal.aborted` right after `await opened()` and return `SHUTDOWN` there.

### IN-03: A failed name table read fails a skill read that could still fork

**File:** `extensions/pi-claude-marketplace/edge/skill-read.ts:123-124`
**Issue:** `forkedRead` awaits `names.get(...)` before it starts the fork. It uses the table only to show the Claude name (`table.skills.get(read.name) ?? read.name`). When that read throws (for example, a `state.json` that does not load), the catch at lines 195-203 turns the whole read into a failed tool result, and the fork never runs. The fallback name is already there.
**Fix:** Catch around `names.get` and fall back to `read.name`, so a display-name lookup cannot fail the fork.

### IN-04: The spawn fake answers during the emit, so no unit test covers a reply that never comes

**File:** `test/platform/subagent-bus-fake.ts`
**Issue:** The fake bus answers a `spawn` request synchronously, inside the emit. Real pi-subagents answers after an `await` (`src/extension/rpc.js:702-713`), and so does the cucumber stand-in (`features/lib/subagent-launch-stand-in.ts:73`). The fake's `throwOn` also makes `emit` throw, which Pi's real bus never does (`event-bus.js` wraps every handler). So the unit tests exercise a throw that cannot happen, and they have no default way to hold a spawn open with no reply. That is why the WR-02 leak was not caught.
**Fix:** Give the fake a mode that holds a spawn reply until the test releases it, or never sends it. Use that mode in the stop-during-spawn and shutdown-during-spawn tests.

---

_Reviewed: 2026-12-18T18:42:30Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
