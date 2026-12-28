---
phase: 05-secrets-in-mcp-servers
review: fourth review round
part: F
status: complete
fixed: [A4-WR-01, A4-WR-03]
documented: [A4-WR-02, A4-IN-01]
skipped: [A4-IN-02]
commits: 2
base: 60b2bb99dd8beb4c04d65ce8e1d1e0908be09d31
---

# Phase 5: Fixes of part F, one hook and one call

A hook changes, asks, and adds a context once for each call through `mcp`, and a pattern with a `-` also guards a direct call.

## What changed

| Finding | Commit | Result |
| --- | --- | --- |
| A4-WR-01 | `10426a21` | Fixed. `bridges/hooks/call-runs.ts` keeps what each hook gave for one call |
| A4-WR-03 | `10426a21` | Fixed for a server in memory and for Pi's built-in MCP |
| A4-WR-02 | `02c81a59` | The sentence is corrected. The code already keeps the promise for `server` |
| A4-IN-01 | `02c81a59` | Documented |
| A4-IN-02 | none | Stays as it is, as the task says |

### One hook, one call

- Each run gets the arguments as the model gave them. The first real change of a hook reaches the server.
- When a nested call for a server with an entry follows, it starts from the model's arguments again. Its hooks change them as they did before this milestone.
- A denial and a stop count in every run.
- The same question of one hook is asked once. Its dialog says that the call can reach another server. A question with another reason is asked again.
- The same context, message, or failure notice of one hook shows once.
- A skill's `once` hook is used up by the call, and it still runs for the nested call.

### Patterns on a direct call

Pi writes each `-` of a tool's name as `_`. A pattern is now tested with each spelling that the name can stand for, and without the hash that Pi adds to a taken name. An `if` condition had no hole, because it holds a full name or a server prefix and no pattern.

### The promise for `server`

pi-mcp-adapter looks up `server` by its exact key, and the hooks of no other server run for such a call. Only the part about a full name was false. It holds for a tool of a server in memory, and for a plugin's tool that Pi lists under that name.

## Each way to call a tool, with each matcher form

The tool is `delete-repo` of a server in memory, beside a second server in memory. Each cell gives the runs of a hook that lets the call pass, then how often its changed input arrives. A denying hook stopped the call in every cell, except in the last two columns. "stops" means that a changed input stops the call, because the hook is for one tool and the call does not show its server.

| Call | Full name | List `a\|b` | `...(a\|b)` | `mcp__.*__delete-.*` | `^full$` | `srv__.*` | `if` | `*` | Another tool, name | Another tool, pattern |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Direct | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 0 | 0 |
| Own proxy, nested call | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 0 | 0 |
| Own proxy, no nested call | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 0 | 0 |
| `mcp` with `server` | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 0 | 0 |
| `mcp`, full name | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 1, 1 | 0 | 0 |
| `mcp`, no `server` | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 2, 1 | 0 | 0 |
| `mcp`, frozen tools | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 2, 1 | 0 | 0 |
| `mcp`, tool left out of the list | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 2, 1 | 0 | 0 |
| `mcp`, reaches a server with an entry | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 1, stops | 3, 1 | 0 | 0 |

A probe outside the repository made the table with the real dispatch code and a stand-in hook, on both sources. On the old source, a direct call passed the denying hook in the columns `...(a|b)`, `mcp__.*__delete-.*`, and `^full$`. The column `*` changed the input 2, 2, 2, and 3 times in the last four rows. Every other cell was equal.

### One more case of each kind

- A guard that is passed: a `once` hook used up on the call of `mcp` did not run for the nested call of a server with an entry. Fixed.
- A guard that is passed: for two tools `a-b` and `a_b` of one server, Pi adds a hash to the second name, so `^...a-b$` missed it. Fixed.
- A guard that the first form of this fix would have passed: the proxy can run a script as a nested call. Answers for the first call must not count for that other tool. Only the first nested call with the same arguments or the same tool counts as a repetition.
- A hook that acts twice: a hook that adds a context or asks did so for each run. Fixed with the same record.

## Evidence

| Check | Result |
| --- | --- |
| Commit hook with `npm run check:commit`, commit `10426a21` | Passed |
| `features/hook/*.feature`, `subagent-child.feature`, `secrets.feature`, and `agent-grants.feature`, profile `adapter` | 944 scenarios passed |
| `features/hook/*.feature`, profile `builtin` | 26 scenarios passed |
| Direct coverage of the 7 changed source files | 100% each |
| `npm run test:unpaired`, `npm run lint`, `npm run fallow`, `npm run check:features` | Passed |

`npm run check` was not run as a whole, and neither were the integration tests or the other feature files. The end of the phase runs them.

Each new scenario failed on the old source: the server received `[tag] [tag] one`, the context came twice, and both tools with a `-` ran past their guards. On the old source, 21 of the new unit cases failed too: 16 in `dispatch.test.ts`, 1 in `event-adapters.test.ts`, and 4 in `builtin-mcp-tool-names.test.ts`. The two cases about a nested call of another tool failed when the code took every nested call as a repetition. The remaining new cases cover new functions, or pin a behavior that did not change.

## Deviations

- The worktree had no cache of the test peers. The project's script `scripts/install-test-peers.mjs` installed the pinned versions into `node_modules/.cache` of this worktree. `npm run test:cucumber:profile` runs the same script.
- One step was added in `features/step_definitions/mcp-implementation.steps.ts`: Pi starts with a tool allowlist. Without Pi's `tool_search`, a scenario cannot call a tool of a server in memory directly.
- `CHANGELOG.md` has a line about patterns under Pi's built-in MCP, because users of the released version see that change.

## Questionable decisions

1. A pattern on a direct call can now also run for a second tool of the server whose name differs only in `-` and `_`. D-PO5-04 said that a hook compares the whole name there. A guard that does not run is the worse error. The rows of D-PO5-04 and D-P5-03 say so now.
2. The user answers one question for all servers that the call can reach. The dialog says that there can be another server, and it does not name it.
3. When two hooks change the input of one call differently for two servers, the last change arrives, as when two hooks of one event change it.

What remains, and where it is written:

- The hook's own command still runs once for each server, so a line in its log can come twice (`docs/hooks-compatibility.md`).
- For a tool name with more than six `_`, a pattern with both `-` and `_` can miss. For a name over 64 characters, a pattern sees only the kept part. A full name still works in both cases (`docs/hooks-compatibility.md`).
- A call of a server with an entry that stays inside the proxy uses up a `once` hook (read in the source, not measured).
- For a server with an entry that the user added, Pi's deferred tool names have `_` for `-` too, and a hook with `-` misses them. This is older than the milestone. It was read in the source of pi-mcp-adapter 7.0.1 and not measured.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
