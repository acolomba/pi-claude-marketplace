---
phase: 05-secrets-in-mcp-servers
review: second review round
part: C
status: complete
fixed: [CR-01 gateway remainder, A2-WR-01, A2-WR-02]
skipped: []
commits: 5
base: 14630d7de33cc37f6ec0a78d2683e6457ea9b465
---

# Phase 5: Fixes of part C, proxy calls and the documents

A hook now judges each call that reaches a server in memory through a proxy tool, also through the gateway `mcp` under `freezeDirectTools`. The documents follow all review fixes of this phase.

## What changed

| Point | Commit | Change |
| --- | --- | --- |
| Task 1 | `9f4738af` | A gateway call that reaches a server in memory is judged as a call of the tool that it asks for, once. New: `bridges/hooks/gateway-servers.ts` |
| A2-WR-02 | `cf3328ee` | A proxy call that spells `delete-repo` gives hooks `delete-repo`, not `delete_repo` |
| A2-WR-01 | `6577fde9` | A cut tool name in a proxy call is read back by its hash, or judged as a guess |
| Task 1 | `a5c6512e` | A scenario whose expectation the previous commit changed (deviation 1) |
| Task 2 | `ab919c0b` | The documents |

### A gateway call with no server

The adapter looks first for a tool with exactly the name that it shows, then for the one server whose tool has the spelling as its own name, then for the server whose name starts the spelling. It refuses a call that fits two servers. Under `freezeDirectTools`, Pi never lists the tools of a server in memory, so the bridge cannot know whether such a server has the tool.

The choice: the hooks run for each server in memory that can have the tool, and the first denial stops the call. A name that belongs to a listed tool of a server with an entry reaches no server in memory. When the call reaches a server with an entry after all, its nested call still runs its own hooks.

### A cut tool name

A name over 64 characters has 55 characters, `_`, and 8 hex digits of a hash. No list that the bridge can read holds the whole name. So the bridge compares the hash with the full names in the hooks.

- If one fits, each hook gets the whole name, and only the hooks of that tool run.
- If none fits, server prefixes, catch-alls, and each pattern that can name the tool run. Full names of other tools do not. The hook gets the kept part and the hash.
- A changed input from a pattern that is only a guess stops the call. The message tells the model to use the tool's own name.

## Evidence

| Check | Result |
| --- | --- |
| Commit hook on the three code commits | passed |
| `mcp-tool-names`, `mcp-tool-hooks`, `tool-failure`, `tool-use`, `subagent-child`, and `mcp-server/secrets`, adapter profile, on the last commit | 210 of 210 |
| `mcp-tool-names` and `tool-use`, builtin profile, on the last commit | 15 of 15 |
| `npm run test:unpaired` with the new documents | passed |
| Direct coverage of each changed source file | 100 % (part of the hook) |

Seen to fail with the old source:

- Task 1: 2 of 4 new scenarios. A denied tool ran, and a changed input did not reach the server. The other two scenarios count one run, and they passed before too. One of them has a nested call.
- A2-WR-02: 1 scenario and 7 unit cases.
- A2-WR-01: 1 scenario (the denied tool ran) and 5 unit cases.

All scenarios run a real Pi with pi-mcp-adapter 7.0.1 and the real setting. For A2-WR-01, a sweep outside the repository ran 2186 spellings from the adapter's own `getToolNameCandidates`, 600 of them cut. No guard was missed, and no tool was read wrongly.

The whole `npm run check` and the whole behavioral suite did not run here.

## Deviations

1. **One commit left a scenario red.** After `6577fde9`, the scenario on a changed input in `mcp-tool-names.feature` failed, because the new rule stops a changed input on a gateway call without a server. The commit hook runs no scenarios, and I committed before I read that run. `a5c6512e` changes the scenario: it now shows the refusal, and then the same call with `server`, whose input the hook changes. The rule itself is a choice (question 2).
2. **Two harness files changed**: `features/lib/upstream/mcp.ts`, so that the text of a block of the tool `mcp` stays as it is, and `features/lib/mcp-server-files.ts`, so that a stub server can name its tool.
3. **`docs/output-catalog.md` changed**, one sentence. It said that `disabled` stays in the store of choices.
4. **Some sentences of the parts A and D are not taken over word for word.** What part A calls a limit of `freezeDirectTools` is closed. The two sentences on an off state in the user file are one now. Part D's code is read in the main checkout, not in this branch, so its sentences are true only after the merge.
5. **`CHANGELOG.md` did not change.** Its lines are true, and the feature is not released.

## Questionable decisions

1. **A hook can run for a call that reaches another server**, when a gateway call names no server. Alternative: skip the hooks and leave a way past a guard. Cost to change: small.
2. **A changed input stops a call whose tool or server is not certain.** A hook that fires for every tool is not affected. Alternatives: apply the change, which can give one tool the input of another, or drop it without a message. Cost: small.
3. **For a cut name, a pattern such as `Edit|Write.*` can run too**, when it can name the tool. A guard that does not run is worse. Cost: small.
4. **The name can differ before and after a call.** Before it, a `_` that the model wrote for a `-` stays. After it, the adapter's result gives the tool's own name. Alternative: keep the first name, which is less often right. Cost: small.
5. **A direct call of a tool in memory still shows `_` for `-`**, because Pi's name has no `-`. The review compares with a direct call of a server that has an entry. Pi gives no way to change it.
6. **Two tools of one server whose names differ only in such characters count as one.** Cost: medium.

Limits that stay:

- A hook with a full name does not run for a cut name when the tool's own name has a character besides letters, digits, `_`, `-`, and `.`.
- For a server with an entry, a call that stays inside the proxy tool reaches no hook, as before (D-CF5-12).
- A call that another extension sends over pi-mcp-adapter's event runs no hook.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The change closes a way past a denying hook.
