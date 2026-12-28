---
phase: 05-secrets-in-mcp-servers
review: third review round, and one finding of the security audit
part: E
status: complete
fixed: [T-05-64, A3-IN-03, A3-WR-02, A3-IN-02]
documented: [A3-WR-01, A3-IN-01]
skipped: []
commits: 3
base: 471373c8511f26fdda5d8b9437ca3bf59fafed9c
---

# Phase 5: Fixes of part E, the last findings on proxy calls

A call of `mcp` that names no server no longer passes a denying hook when Pi's tool list leaves the tool out.

## What changed

| Finding | Commit | Result |
| --- | --- | --- |
| T-05-64 (audit) | `a6dc35da` | Fixed. Every server in memory counts for a call that does not show its server |
| A3-IN-03 | `a6dc35da` | Fixed, more strictly than the review proposed (question 1) |
| A3-WR-01 | `99acdb4d` | Documented: a script must accept `delete-repo` and `delete_repo` |
| A3-WR-02 | `567fa336`, `99acdb4d` | The sentence is corrected, and a scenario with two servers pins the behavior |
| A3-IN-01 | `99acdb4d` | Documented: `mcp__.*` stops such a call when it changes the input |
| A3-IN-02 | `567fa336` | Fixed for a list of names at the start of a pattern, such as `^(Bash\|Write)$` |
| Two lines of the audit | `99acdb4d` | Added to "Where a secret can still be read" |

### Pi's tool list proves only that a tool exists

Pi leaves out each tool that an agent disallows, and pi-mcp-adapter still runs it inside the proxy. So `gatewayServers` does not remove a server because of the list. One server is certain only when it is the only one in memory and Pi lists the asked tool for it, or when the spelling names it.

A listed tool from the adapter's file still shows that the call reaches no server in memory, but only when the call spells exactly the name that the adapter shows. Pi folds the names of deferred tools (`mcp__github__create_issue`). The adapter's own name can differ from such a name, and the spelling can then be the own name of a tool in memory. So a folded name does not count.

The other readers of Pi's list were checked:

- `mcp-limits.ts` refuses a call without a server when its tool name can be the limited tool, without the list.
- `identify`, `secret-results.ts`, and the source checks look up the tool of an event that Pi reports.
- `mcp-builtin-status.ts` shows a status and guards nothing.

### Why a direct call keeps `_`

Pi's `getAllTools()` gives the name, the description, the parameters, the namespace, and the source, but not the label. Only the label of pi-mcp-adapter 7.0.1 (`MCP: delete-repo`) holds the tool's own name. The result of the call also holds it (`details.tool`), which is too late for a `PreToolUse` hook. This was read in the source of both packages.

## Evidence

| Check | Result |
| --- | --- |
| Commit hook on the two code commits | passed |
| `mcp-tool-names`, `mcp-tool-hooks`, `tool-use`, `tool-failure`, `subagent-child`, `mcp-server/secrets`, adapter profile, on `99acdb4d` | 213 of 213 |
| `mcp-tool-names`, `tool-use`, `subagent-child`, builtin profile, on `99acdb4d` | 41 of 41 |
| `npm run test:unpaired` with the new documents | passed |

Seen to fail with the source of `471373c8`:

- The scenario of the audit, with real pi-subagents and pi-mcp-adapter 7.0.1: the denied tool answered `echo:pg3`.
- The scenario with two servers: the hook ran once in place of twice.
- The scenario with a cut name: the hook for `^(Bash|Write)$` stopped the call with its own reason.
- 5 unit cases of `gateway-servers` and 3 of `proxied-tool-names`.

`pi --exclude-tools` in the main session was not run. It uses the same function and the same filtered list. The whole `npm run check` and the whole behavioral suite did not run here.

## Deviations

1. **The security finding came during the work**, so there are three commits and not two.
2. **Three harness files changed**: a stub server can list a second tool (`features/lib/mcp-stub-server.ts`, `features/lib/real-subagent-child.ts`), and a step names it (`subagent-hooks.steps.ts`).
3. **The scenario for a cut name got a second hook and a new title.** No new scenario was needed.
4. **The D-PO5-04 row of `PROJECT.md` changed**, one sentence.

## Questionable decisions

1. **A shown name of a user's server does not settle the server.** `mcp({tool: "github_create_issue"})` now also runs the hooks that fit every tool of each server in memory, because Pi gives only the folded name. A hook that denies a whole server in memory then stops this call, until the model names `server`. Alternative: accept the folded name, and leave a way past a guard when a server gives its tool such a name. Cost to change: small, in `hasShownName`.
2. **`mcp__.*` that changes the input stops a call without a server.** Decision 1 makes this more frequent. Alternative: treat `mcp__.*` as `*`. The change would then reach the right tool, but the hook would read a wrong `tool_name`. Cost: small.
3. **The hook after a direct call also reads `_`**, although the result holds the tool's own name. So one direct call has one name. Cost to change: small.
4. **`Bash.*` still runs for a cut name.** The pattern has no `^`, so it can match an MCP tool with `Bash` in its name.

Limit that stays, not in the documents: a spelling that starts with the name of one server in memory runs only that server's hooks. If a second server in memory gives a tool exactly this text as its own name, and the first server has no such tool, the call passes the hooks of the second one. Read in source.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The change closes T-05-64, a way past a denying hook.
