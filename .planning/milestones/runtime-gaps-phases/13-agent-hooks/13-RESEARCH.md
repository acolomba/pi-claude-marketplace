# Phase 13: Agent Hooks - Research

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked decisions and research questions

[VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:7-11,16-49]

<!-- DATA_oc8baexr_START -->
### Phase Boundary

A hook of the type `agent` runs its prompt as a pi-subagents child with read-only tools, and the child's answer acts as Claude Code's does.

Out of this phase: any change to Pi (D-RG-02); a child runner of our own.

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review.

### Upstream evidence

- `13-UPSTREAM-PROBE.md`, Claude Code 2.1.348 and pi-subagents 0.89.2. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### The child (D-RG13-01; HTYP-06)

- A structured delegation through the client of Phase 6, awaited inside the hook. The agent is one of this extension's own, registered for that run and removed after it (Phase 6, R2), with a structured result.
- Its tools are `read`, `grep`, `find`, and `ls`. Claude Code's child also has Bash, Edit, and Write, but only where the user's allow rules let them through. Pi has no such rules, so they stay out: a named difference.
- The prompt names the transcript file, as in Claude Code. The model follows the rule of D-RG12-02, if Claude Code's own rule for this type is the same (a question for the research).
- The child cannot start another child, and an `agent` hook never runs for its own child (HTYP-08).

### The bound (D-RG13-02)

- Claude Code stops the child after 50 turns. pi-subagents has no turn limit. The hook's timeout (60 seconds by default) and a budget of 50 tool calls stand in for it. Each end gives no verdict, and the action goes on, as after Claude Code's 50 turns. A named difference, with a drafted request to pi-subagents that Phase 15 shares.

### The answers (D-RG13-03)

- `ok: false` acts as a `prompt` hook with `continueOnBlock`: the reason goes to the model and the turn goes on. `impossible` has no effect. No answer, a failure, and a timeout give no verdict.

### Where it cannot run (D-RG13-04)

- Without pi-subagents: the hook is unsupported at install, with the existing marker for a missing companion, and it does not run.
- In a background child, nobody answers a delegation. The hook does not run there, and a debug line says so: a gap of pi-subagents.

### Questions for the research

- The model of an `agent` hook in Claude Code, and its `model` field.
- A child that calls its result tool in the wrong form, and whether the prompt can avoid it.
- A hook on `PreToolUse` while the model runs several tools at once: several delegations at the same time, and the limits of pi-subagents.
- Whether the child-only entry of Phase 6 is of use here.
<!-- DATA_oc8baexr_END -->

### Discretion and deferred work

Use the research questions above to guide the implementation. Keep the two exclusions under Phase Boundary. [VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:9-11,44-49]

</user_constraints>

## Summary

**Proceed with the foreground event API.** Six synchronous start acknowledgements across two parent calls, three per callback, confirm that the existing synchronous owner check works. The four inspection tools plus `structured_output` were the entire advertised child tool list with the supervisor bridge off. The foreground child got an active-agent tag, while the background process marker was absent. Use a unique runtime agent and dispose it on every exit. [VERIFIED: Pi spike P1–P3 below] [VERIFIED: extensions/pi-claude-marketplace/platform/subagent-bus.ts:487-511]

**Record the network and data decision first.** A child read a synthetic file outside its working directory. The tool list restricts operations but leaves file visibility to the process. A trusted hook can cause multiple model requests containing event data, transcript content and other local files. Extend NFR-5 and document that exposure before enabling dispatch. Preserve the existing offline paths. [VERIFIED: Pi spike P1] [VERIFIED: .planning/PROJECT.md:2180,2944-2945]

**Enforce the verdict budget separately.** A hard limit of two allowed a corrected result on attempt four after three malformed submissions. The peer reported all four calls. Use the peer budget, reject results over the limit, cancel on observed overrun and keep an independent deadline. Record the remaining inability to stop at an exact assistant turn or count malformed calls before they happen. [VERIFIED: Pi spike P3] [VERIFIED: pi-subagents/src/slash/delegation-adapters.js:292-304]

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Reason |
|---|---|---|---|
| Admission and dependency | Domain and install orchestration | Persistent inventory and renderers | Decide before projecting away handlers. The stored entry has `event: Type.String()` and `matcher: Type.Optional(Type.String())`. [VERIFIED: extensions/pi-claude-marketplace/persistence/state-io.ts:69-72,121-128] |
| Eligibility and effects | Hook bridge | Session runtime | Keep matching, ownership, trust, deadlines and verdict folding with the event. [VERIFIED: extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:238-272,300-320,379-423] |
| Child lifecycle | Platform bus | Companion and Pi | Extension owns policy and cancellation. Companion owns the foreground child, tools and provider calls. [CITED: https://github.com/nicobailon/pi-subagents/blob/main/docs/extension-api.md#structured-delegation-api] |
| Answer | Domain | Hook bridge | Reuse `verdictOf(value: unknown)` and let the event determine the outcome. [VERIFIED: extensions/pi-claude-marketplace/domain/components/hooks/hook-verdict.ts:11-30] |

<phase_requirements>

## Phase Requirements

| ID | Description | Research support |
|---|---|---|
| HTYP-06 | An `agent` hook runs its prompt as a pi-subagents child with a limited tool set and reads the same answer. What pi-subagents cannot give (the turn limit, for example) closes as a named gap with a drafted request. Without pi-subagents, the hook is reported as unsupported. **[decision]** | P1–P3, C1 and the validation matrix. [VERIFIED: .planning/REQUIREMENTS.md:69] |
| HTYP-08 (existing invariant) | A child session that a hook or a skill starts cannot start further children without limit. The child carries a marker, and a recorded depth limit stops the chain with a notice. | Check foreground tag and depth, background early skip, no self-dispatch. [VERIFIED: .planning/REQUIREMENTS.md:71] |

Ship working behavior with failing controls. Close each remaining companion limitation with its user-visible effect and a draft under `.planning/upstream/`. Record the IDs before the plan, include delegation and recursion evidence in the summary and promote the supplied probe to the research docs. [VERIFIED: .planning/REQUIREMENTS.md:12-22] [VERIFIED: .planning/ROADMAP.md:557-570] [VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:18-26]

</phase_requirements>

## Project Constraints (from AGENTS.md)

- Trace callers before changing functions. Use CodeGraph first in this indexed checkout, GSD for this phase, and Fallow before deleting unused items or consolidating duplicates. Read the relevant TypeScript rules and pair every production module with its mirrored owner test. [VERIFIED: AGENTS.md:5-9,97-110,133-148,171-172] [VERIFIED: .agents/skills/typescript-unit-tests/rules/pairing-and-design.md:7-15]
- Match Claude Code unless an identified decision or Pi limitation permits a difference. Use the compatibility research skill. Keep strict TypeScript, the discriminated resolver, current peer floor, atomic writes and scope/clone containment. Preserve retry, apply/reload and cross-generation reset recovery. Keep independently scoped `user` and `project` installs. Enforce NFR-5, read all named decisions before changing process/network launch code. Use one mode-selected transport, no direct streams or console outside gated debug, English only and no telemetry. [VERIFIED: AGENTS.md:55-69]
- Use approved branches, no commits or pushes to `main`, no history rewrites. Follow committing skill for commits and PR titles, run hooks. Use Plain and humanizer for PR descriptions, offer the coordinated version bump and changelog, require zero new SonarCloud issues, audit and close a shipping milestone before squash merge. Prefix window descriptions with the milestone, keep phase separate and never edit the windows ledger manually. Put IDs on amended constraints, detail in decision rows and `## Threat Flags` in every summary. [VERIFIED: AGENTS.md:11-45]
- Require a discriminating offline Cucumber scenario per visible behavior, 100% isolated coverage per pair and combined-tree checks at all gates. [VERIFIED: AGENTS.md:35-41,65] [VERIFIED: .agents/skills/local-verification/rules/gates.md:5-7]

## Standard Stack

| Existing component | Version or contract | Role |
|---|---|---|
| Pi | `"@earendil-works/pi-coding-agent": ">=1.9.1"`, installed `"version": "1.9.1"` | Host and scripted-provider API. [VERIFIED: package.json:62] [VERIFIED: node_modules/@earendil-works/pi-coding-agent/package.json:1-5] |
| Companion | `"pi-subagents": ">=0.89.2"`, installed `"version": "0.89.2"` | Optional peer through process-local events only. [VERIFIED: package.json:66,76-78] [VERIFIED: pi-subagents/package.json:1-10] |
| Runtime and tests | `"node": "^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0"`, `"typescript": "^6.0.3"`, `"@cucumber/cucumber": "^13.3.0"` | Use `node:test`, `node:assert/strict`, `strong-mock` and existing profiles. [VERIFIED: package.json:18-39,112-113] [VERIFIED: .agents/skills/typescript-unit-tests/SKILL.md:8-12] |

## Environment Availability

Plan no install or dependency update. Node `v26.15.1`, npm `11.21.3`, TypeScript `6.0.3` and Cucumber `13.3.0` were available. The local floor peer was usable through an explicit extension path. [VERIFIED: node --version and npm --version, 2026-12-22] [VERIFIED: node_modules/typescript/package.json:5] [VERIFIED: node_modules/@cucumber/cucumber/package.json:11] [VERIFIED: P1]

## Package Legitimacy Audit

Registry metadata for the existing peer dates `0.89.2` to `2026-11-21T06:00:59.963Z`. The unversioned check flagged the newer `0.91.0` release `SUS` for `too-new`. Do not substitute latest. The gate also returned `SUS` for unversioned Pi and TypeScript. These observations concern registry metadata, not a package recommendation. [CITED: https://registry.npmjs.org/pi-subagents] [VERIFIED: GSD package-legitimacy and classify-confidence probes, 2026-12-22]

## Architecture Patterns

### System Architecture Diagram

```text
plugin or skill -> event/type admission -> staged hooks + companion requirement -> install/list/info
                                         |
live Pi event -> match + if + dedupe -> session/trust/child check
                                         | skip -> unchanged
                                         v
                              model + bounded event + transcript path
                                         |
                         register unique runtime agent -> absent -> unchanged
                                         v
                         foreground bus -> Pi child -> model provider
                                 |             ^          |
                                 |             +-- inspection tools
                                 v
              deadline / shutdown / overrun -> cancel + release -> no verdict
              timely structured answer -> validate -> apply event outcome -> release
```

Proposed flow based on D-RG13-01 through D-RG13-04 and existing routing. [VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:24-42] [VERIFIED: extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts:67-85,100-128]

### Spike evidence and reproducibility

**C1 — model rule, 2026-12-22.** Ran `claude --version` then `claude -p --settings <inline-settings> --model claude-opus-4-6 --allowedTools Read --debug-file <tmp>/debug.log -- probe` in `env -i` with a temporary home/config, `unshare -rnm`, tmpfs masking the real home, loopback only, dummy key and a local HTTP stub. The main stream requested a single read of a fixture then returned done. Four PreToolUse agent declarations matching Read used distinct prompt tags, timeout four seconds and the fields below. Each verifier received a scripted StructuredOutput success. Exit 0. [VERIFIED: C1 local Claude Code 2.1.353 loopback run]

| Field | Observed verifier request model |
|---|---|
| omitted | `claude-haiku-probe` |
| `haiku` | `claude-haiku-probe` |
| `sonnet` | `claude-sonnet-probe` |
| `claude-sonnet-4-5` | `claude-sonnet-4-5` |

The stub environment set `ANTHROPIC_DEFAULT_HAIKU_MODEL=claude-haiku-probe` and `ANTHROPIC_DEFAULT_SONNET_MODEL=claude-sonnet-probe`. Earlier 2.1.348 with the first unset used `claude-opus-4-6`. Apply D-RG12-02 and explicitly pass the resolved provider and model. Keep fallback to keyed Haiku on the session provider then the session model. Keep an unavailable explicit model diagnostic safe. C1 did not exercise an unavailable provider. [VERIFIED: C1] [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:17-23,38] [VERIFIED: .planning/PROJECT.md:2945] [VERIFIED: extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts:7-37]

**P1–P3 — Pi 1.9.1 and companion 0.89.2, 2026-12-22.** From a disposable project with two synthetic files, ran `env -i HOME="$d" PATH="$PATH" PI_OFFLINE=1 PI_CODING_AGENT_DIR="$d/pi" TMPDIR="$d" timeout 18s unshare -rn node "$root/node_modules/.bin/pi" --no-session --no-extensions --no-skills --no-prompt-templates -e "$d/ext.ts" -e "$p" --model faux/probe13 -p probe`. Here `$p` was the optional peer cache copy. A test extension registered an in-process faux provider. Two reads in one parent assistant message each triggered three distinct requests via Promise.all in the event callback. Each had unique IDs and its own registration, reply listener and disposal. P1–P3 exited 0. [VERIFIED: local Pi runs P1–P3] [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:3,9,43]

- **P1.** Both parent callbacks ran, with no parent callback from child activity. Children 5 and 6 overlapped and 6 finished first. Child 1 received `Tool bash not found`. Child 6 read the dummy file one directory above the project and received `outside-data`. The exact advertised set was `["read","grep","find","ls","structured_output"]`. With `hard: 50` and `block: "*"`, fifty reads succeeded. The result at 51 received `Tool budget hard limit reached after 51 tool calls (hard 50).` and the terminal status was `structured_output_failed`. [VERIFIED: P1]
- **P2.** A disposable child-only extension registered a read refusal. It saw `<active_agent name="pcm-judge-1"/>` with no background marker. It blocked reads with `probe refusal` and accepted the final result. Exact-tuple cancel at 15 ms returned `cancelled` with `Subagent stopped before completion.` A delayed response still reached the read guard. Never infer immediate cessation from a cancellation request. [VERIFIED: P2]
- **P3.** Added `allowNestedSubagents: false`. All six starts were acknowledged before emit returned. A child sent `{"ok":true}` three times and received `value: missing` and `ok: unknown field`. Only the corrected fourth submission reached the child call guard. The terminal log was `["end","4","completed",null,{"kind":"structured","value":{"ok":false,"reason":"4"}},4]` despite a hard limit of two. This falsifies a strict bound on attempted calls. The prompt should demonstrate the wrapper and request one final submission. Prompt reliability on real models remains untested. [VERIFIED: P3]

### Component responsibilities and planning order

Use source citations relative to the extension root and the installed companion package where indicated. [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:3,10-11]

1. **Policy, evidence and test fixture.** Add D-RG13-01 through D-RG13-04 to Key Decisions, amend NFR-5 and refresh its generated project block. State what reaches a provider, repeated requests, possible charges, cross-provider selection and read access. Keep the previous probe's limits explicit and add C1/P1–P3 as dated supplements. No test should assert an unverified upstream observation. [VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:18-42] [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:91-96] [VERIFIED: AGENTS.md:25-27,63]
2. **Platform client and lifecycle.** Extend `delegate` narrowly to send structured mode alongside existing `result: { kind: "text" }`. Keep `context: "fresh"` and `intercomBridge: { mode: "off" }`. Preserve the text fork shape. The response projection currently reduces structured results to `text: payload.result?.kind === "text" ? payload.result.text : ""`. Return the validated envelope's unknown value and bounded count for the hook. Keep all three IDs, getter guards and synchronous start detection. Race the wait against caller cancellation, shutdown, generation replacement and an independent deadline. On abandonment cancel once, close listeners, drop marks, dispose registration and settle locally even if the peer never replies. Do not log raw peer errors. [VERIFIED: platform/subagent-bus.ts:281-345,369-410,435-511] [VERIFIED: .planning/phases/06-forked-skills/06-01-SUMMARY.md:75-79,96] [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:50-51]
3. **Depth and inherited limits.** Skip immediately when `PI_SUBAGENT_CHILD=1`, with one debug line. A foreground launch must never set that process variable. Use a unique namespaced agent, its active-agent tag and Phase 6 launch/mark protocol with the child-only entry. Carry the active run's restrictions and the existing whole `Agent` and `Workflow` refusals. Keep registration and the native allowlist decisive if the entry is missing. Cancel and ignore the result if required guard confirmation fails. Never load the parent extension into this child, start a nested agent, or run a fallback inline. Test nested attempts even with extensions installed. [VERIFIED: .planning/PROJECT.md:2912-2914] [VERIFIED: .planning/phases/06-forked-skills/06-03-SUMMARY.md:76-80] [VERIFIED: platform/subagent-child.ts:15-31] [VERIFIED: pi-subagents/src/extension/index.js:216-220] [VERIFIED: P1–P3]
4. **Eligibility and bounded launch.** Run after matcher, `if` and dedupe. Generalize the prompt winner, registration and trust checks to both model types. Keep the winner's entire identity including scope, origin and all once-copies. Recheck session, generation, enabled state, trust and abort after queueing and before accepting an answer. Exclude observer-only stops before delegation. Share the existing bounded scheduler as a local recommendation, preserving immediate command and HTTP starts and routing-order folding. Give every attempt an independent identity, even across paired edits. [VERIFIED: bridges/hooks/dispatch.ts:238-272,300-320,379-423] [VERIFIED: bridges/hooks/observed-subagent.ts:43-60] [VERIFIED: .planning/phases/12-prompt-hooks/12-05-SUMMARY.md:69-74]
5. **Input and deadline.** Reuse `buildTranslationContext`, `serializeWithTruncation(buildPayload(entry.claudeEvent, event, context))` and the prompt substitution function. Preserve escaped `$ARGUMENTS`, append `ARGUMENTS:` when no substitution occurs, and use the existing `transcriptPath` or `""` for in-memory sessions. Ask the child to inspect the file only when available. Do not copy Phase 12's Stop history into the child. Keep the event separate from trusted instructions. The resolver already contains `agent: 60`. Extend the prompt minimum and safe timeout label to agent hooks. Convert seconds once to positive integer milliseconds within the peer maximum `2147483647`. [VERIFIED: bridges/hooks/dispatch-prompt.ts:218-245] [VERIFIED: bridges/hooks/prompt-request.ts:6-17] [VERIFIED: bridges/hooks/translation-context.ts:113-143] [VERIFIED: bridges/hooks/timeout.ts:43-44,93-95,150-169] [VERIFIED: .planning/phases/12-prompt-hooks/12-UPSTREAM-PROBE.md:66] [VERIFIED: pi-subagents/src/slash/delegation-request.js:66-75]
6. **Verdict and admission.** Only a timely `"completed"` result of kind `"structured"` counts. Validate `value` with `verdictOf`. Allow optional boolean `impossible` at the boundary and ignore it in agent semantics. Never parse text as a fallback. A successful true answer permits normal handling. On false omit `endsTurn` regardless of declaration. Preserve the original failure or result after tools, stop input or expansion where actionable, and use existing capped feedback on live settlement. Keep stronger sibling denials. Use `The hook gave no reason.` when needed. Give a safe agent-specific warning and debug cause on failure, with no raw output. Keep skipped/stale cases distinct from attempted failures and successful once-consumption. [VERIFIED: domain/components/hooks/hook-verdict.ts:11-30] [VERIFIED: bridges/hooks/dispatch-prompt.ts:64-92] [VERIFIED: .planning/PROJECT.md:2947] [VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:35-42]
7. **Install and compatibility.** Add `"agent"` to the runnable table and router in the same buildable change. Reuse the key fields `resolvedSource`, `handlerDecl.type`, `handlerDecl.prompt`, `handlerDecl.model ?? null`, `handlerDecl.if ?? ""`. Preserve seven eligible rows (`UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `Stop`, `UserPromptExpansion`, `SubagentStop`) and eight mismatch rows. Keep `"mcp_tool"` as the unsupported control. [VERIFIED: domain/components/hooks/handler-types.ts:20-54,66-79] [VERIFIED: bridges/hooks/handler-router.ts:67-85] [VERIFIED: .planning/phases/12-prompt-hooks/12-08-SUMMARY.md:77-79]
8. **Keep the companion marker after projection.** Compute an optional presence flag or positive count alongside `forkCount: Type.Optional(Type.Integer({ minimum: 1 }))` before reducing plugin and eligible skill declarations to event/matcher pairs. Prefer a single boolean if no UI needs a count. Thread through staged and fresh info data, install, enable, list, update, reinstall and reconciliation. Keep older records readable. Exclude mismatches, unsupported entries and skipped skill sources. Preserve the existing `{requires pi-subagents}` marker when missing. Keep a missing companion recoverable without making every supported declaration require partial install. Test earlier omitted declarations through explicit restaging and reload. [VERIFIED: persistence/state-io.ts:69-72,115,121-128] [VERIFIED: domain/components/hooks.ts:573-583] [VERIFIED: domain/components/hooks/pi-subagents-need.ts:27-62] [VERIFIED: orchestrators/plugin/info.ts:3733-3748] [VERIFIED: orchestrators/plugin/list-installed-row.ts:62-69] [VERIFIED: .planning/phases/06-forked-skills/06-08-SUMMARY.md:62] [VERIFIED: .planning/phases/12-prompt-hooks/12-08-SUMMARY.md:77-79]

## Don't Hand-Roll

| Concern | Reuse | Avoid |
|---|---|---|
| Child execution | `registerRuntimeAgent` and `delegate` [VERIFIED: platform/subagent-bus.ts:245-269,435-511] | Process runner, direct peer import, calling the subagent tool recursively, background RPC or inline fallback |
| Model and answer | `selectPromptModel`, `verdictOf` [VERIFIED: bridges/hooks/hook-model.ts:7-37] [VERIFIED: domain/components/hooks/hook-verdict.ts:11-30] | A second resolver, a permissive text parser or a second model request |
| Tool policy | Native tool list plus Phase 6 guard for additional rules [VERIFIED: fork-child.ts:3-24] [VERIFIED: pi-subagents/docs/watchdog.md:169-188] | New permission language, enabling Bash, or granting explicit permissions that override user denials |

## Common Pitfalls

- **Overrun still says completed.** The native gate increments at `"tool_call"`. Reported progress increments at `"tool_execution_start"`. Terminal `toolCalls: progress?.toolCount ?? 0` is only available with usage. Stop waiting on any observed count above 50, reject over-budget terminal success and require credible positive integer counts for structured completion. Test missing usage, malformed counts, a valid result exactly at 50, and a result as call 51. Guard against late updates and replies. The timeout still matters. [VERIFIED: P1,P3] [VERIFIED: pi-subagents/src/runs/shared/subagent-prompt-runtime.js:608-630] [VERIFIED: pi-subagents/src/runs/foreground/execution.js:1035-1057] [VERIFIED: pi-subagents/src/slash/delegation-adapters.js:216-235,292-304]
- **Collision and saturation.** The peer has `MAX_RUNTIME_AGENTS_PER_PI = 200`, `MAX_AGENT_NAME_LENGTH = 128` and a bounded history of 8,192 identities. Duplicate logical nodes receive `duplicate_node`, full histories can return `unavailable_context`. Refuse the run without another agent or retry. Do not promise unlimited parallelism. [VERIFIED: pi-subagents/src/agents/runtime-agent-registry.js:7-11,327-344] [VERIFIED: pi-subagents/docs/extension-api.md:374-384,415-426]
- **Partial isolation.** The foreground marker identifies a child. It does not imply a filesystem sandbox or that parent command hooks ran. Native permissions can add a watchdog model decision for `ask`. Document companion-managed artifacts and policy. Test no extra model-facing tools and no self-hook. [VERIFIED: P1–P3] [VERIFIED: pi-subagents/docs/watchdog.md:169-188] [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:24-26,43-46]

## Code Examples

Request fragment from P1 with the Phase 13 budget. Supply the three IDs, selected model, cwd, agent, task, timeout and object schema separately. The child submits the wrapped object, while the parent's validator receives only the returned inner object. [VERIFIED: P1,P3] [VERIFIED: platform/subagent-bus.ts:282-290,487-497] [VERIFIED: pi-subagents/docs/extension-api.md:344-371] [VERIFIED: pi-subagents/src/slash/delegation-adapters.js:257-271]

<!-- DATA_ep42kisc_START -->
```ts
{
  context: "fresh",
  intercomBridge: { mode: "off" },
  toolBudget: { hard: 50, block: "*" },
  result: { kind: "structured", schema }
}
```
```json
{"value":{"ok":false,"reason":"4"}}
```
<!-- DATA_ep42kisc_END -->

## State of the Art

Claude Code 2.1.348 reached `Agent turn 50 hit max turns, aborting`. The installed companion changelog says `Remove assistant turn budgets`. Draft one shared Phase 13/15 request for a true assistant-turn maximum with distinct terminal status, final usage, malformed-call accounting and reliable cancellation. Include separate requests or cross-references for missing foreground command-hook propagation and unavailable background delegation. Keep these as drafts. [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:25,35,49-51,59-66] [VERIFIED: pi-subagents/CHANGELOG.md:1420] [VERIFIED: .planning/REQUIREMENTS.md:12-18]

## Security Domain

| ASVS 5 area | Threat flags and controls |
|---|---|
| Secure coding and architecture | Treat plugin text, event JSON, paths and peer replies as untrusted. Gate launches on live trusted ownership and exact IDs. Keep tool restrictions native and test read access separately. [CITED: https://github.com/OWASP/ASVS/blob/master/5.0/en/0x24-V15-Secure-Coding-and-Architecture.md] [VERIFIED: P1–P3] |
| Logging and error handling | Keep prompt, file content, peer error, raw response, provider credentials and progress text out of notices and debug logs. Forward only the intended reason through the normal event channel. A missing verdict allows the action, so this hook cannot serve as an authorization boundary. [CITED: https://github.com/OWASP/ASVS/blob/master/5.0/en/0x25-V16-Security-Logging-and-Error-Handling.md] [VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:31-42] |

Include disclosure of arbitrary process-readable files and retained peer artifacts, spoofed or crossed results, recursive launches, stale session effects, and cost or resource exhaustion in the threat model. Leave authentication and transport to the configured host and companion. Include `## Threat Flags` in each summary. [VERIFIED: P1–P3] [VERIFIED: AGENTS.md:25-32]

## Validation Architecture

### Test framework and sampling

Use the existing Node runner with isolated Pi home, plus Cucumber `adapter` and `builtin`. The table gives focused commands, with names for proposed files. Treat full profile and combined-tree runs separately from short focused checks. Record the failing control and the passing result. [VERIFIED: .agents/skills/local-verification/rules/commands.md:7-15] [VERIFIED: .agents/skills/cucumber/rules/layout.md:5-18]

### Phase Requirements → Test Map

| ID | Behavior and proposed scenario titles | Test and quick command | Coverage today |
|---|---|---|---|
| HTYP-06 | A hook without the companion names the requirement. After restaging the same plugin runs once. Include skill-only, mixed, skipped and mismatch cases. | Cucumber proposed `features/hook/agent-hooks.feature`. Unit `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/pi-subagents-need.test.ts` | Extend dependency owner and create feature. [VERIFIED: domain/components/hooks/pi-subagents-need.ts:27-62] |
| HTYP-06 | A denied read sends the reason and the turn continues. A successful check allows the action. A failed judge leaves it unchecked. Verify mixed sibling outcomes, Stop and input policy through owner tests for unprobed events. | Proposed `features/hook/agent-outcomes.feature`. Unit `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/dispatch-agent.test.ts` | New pair and scenarios. [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:30-38,91-96] |
| HTYP-06 | Concurrent checks receive their own answers. Late, malformed and over-budget replies never deny the action. Check synchronous acknowledgement, disposal, loser cleanup and stale trust. | Unit `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/platform/subagent-bus.test.ts` and real-peer P1/P3 conformance | Extend the bus owner. Add scripted peer fixture. [VERIFIED: platform/subagent-bus.ts:435-511] |
| HTYP-06, HTYP-08 | A hook child cannot launch another child. Background and observer-only sessions skip checks. Test no hook on its own calls, no real credential access, missing guard, withheld response, shutdown, offline commands and reload. | Proposed `features/hook/agent-isolation.feature`. Quick owner `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/observed-subagent.test.ts` | Extend observer and Phase 6 child tests. [VERIFIED: bridges/hooks/observed-subagent.ts:43-60] [VERIFIED: .planning/phases/06-forked-skills/06-03-SUMMARY.md:76-80] |

### Wave 0 gaps

- Add a local scripted child path to the existing model fixture. Distinguish parent, prompt judge and structured child by the tool schema and unique tag. Log only fixture metadata. Assert complete tool inventory, identity, event substitution, transcript path, elapsed deadline and exact response count. Include parallel replies in reverse order. [VERIFIED: features/lib/scripted-model/extension.ts:520-559] [VERIFIED: P1–P3]
- Add peer conformance tests only for facts unavailable to public steps. Keep a first comment identifying the class. Include native restrictions and cancellation behavior, static command-wire catalog checks and both fresh and persisted inventories. [VERIFIED: .agents/skills/typescript-unit-tests/SKILL.md:28-40] [VERIFIED: .planning/phases/12-prompt-hooks/12-08-SUMMARY.md:77-79]
- Per edit run the owner command and `npm run test:coverage:direct -- <path>`. For each changed feature run `npm run test:cucumber:profile -- --profile adapter <path>` and repeat for builtin as applicable. Run `npm run check:features` and `npm run test:cucumber`. Record the hook's `npm run check:commit` when applicable. Run `npm run check` on the combined tree after wave merges, at the phase and merge gates and before handoff. Reuse only unchanged inputs with current-session evidence. [VERIFIED: .agents/skills/local-verification/rules/commands.md:5-15] [VERIFIED: .agents/skills/local-verification/rules/gates.md:5-7]

## Assumptions Log

| ID | Proposed policy requiring review | Risk |
|---|---|---|
| A1 | [ASSUMED] Share the per-event twelve-slot queue between prompt and agent checks. | Mixed buckets can delay prompts. The probe confirms concurrency, not a common upstream queue. |
| A2 | [ASSUMED] Apply open run restrictions via the Phase 6 guard and reject an unconfirmed guard or missing usage as no verdict. | Stricter checks may skip a legitimate decision. The native four-tool list remains mandatory. |
| A3 | [ASSUMED] Reuse the safe prompt failure notice policy with agent wording. | The original probe did not pin every event's text. |

## Research follow-up

- D-RG13-01 through D-RG13-04 await review under the autonomous mandate. Explicitly record the data sent to providers, treatment of inherited restrictions, and the gap between blocking calls and terminating a model. If the project requires filesystem confinement or immediate termination, the demonstrated runner alone cannot establish those guarantees. [VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:18-42] [VERIFIED: P1–P3]
- Confirm whether the host has already accounted for child usage before adding any parent usage. Keep usage reporting separate from enforcement. C1 leaves unavailable-model fallback unmeasured. Keep the remaining original uncertainties out of compatibility scenario assertions. No paid latency measurement. [VERIFIED: pi-subagents/docs/extension-api.md:381-386] [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:91-96]
- No technical blocker to the scoped foreground event path. Document skipped background hooks, foreground command-hook isolation and turn-limit differences. No changes to Pi or external messages. [VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:9-11,26-42] [VERIFIED: P1–P3]

## Sources

- **Primary evidence** includes the source ranges above, the [recorded upstream probe](13-UPSTREAM-PROBE.md), [Phase 6 rulings](../06-forked-skills/06-CONTEXT.md), [Phase 12 evidence](../12-prompt-hooks/12-13-SUMMARY.md) and local experiments C1 and P1–P3. [VERIFIED: .planning/phases/13-agent-hooks/13-CONTEXT.md:53-57]
- **Secondary evidence** includes the [Claude hook reference](https://code.claude.com/docs/en/hooks#agent-based-hooks) and the [companion event API](https://github.com/nicobailon/pi-subagents/blob/main/docs/extension-api.md#structured-delegation-api), checked 2026-12-22. Live docs can move ahead of installed releases. [CITED: https://code.claude.com/docs/en/hooks] [CITED: https://github.com/nicobailon/pi-subagents/blob/main/docs/extension-api.md]
- **Confidence** is MEDIUM for the stack, architecture and pitfalls per `classify-confidence --provider websearch --verified`. Source and experiment tags refer to the exact observed builds only. A1–A3 remain proposed decisions. [VERIFIED: GSD classify-confidence, 2026-12-22]

## Metadata

Researched 2026-12-22 against checkout `1abde297`. Recheck on peer changes or before relying on newer upstream behavior. [VERIFIED: git rev-parse --short HEAD, 2026-12-22]
