import type {
  HookExecResult,
  HookFailure,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";

void ({ kind: "noop" } satisfies HookExecResult);
void ({ kind: "noop", suppressOutput: true } satisfies HookExecResult);
void ({ kind: "noop", asyncOnStdout: true, succeeded: true } satisfies HookExecResult);
// @ts-expect-error a hook that runs in the background cannot supply a directory
void ({ kind: "mutate", asyncOnStdout: true, worktreePath: "/work" } satisfies HookExecResult);

void ({ kind: "block" } satisfies HookExecResult);
void ({ kind: "block", endsTurn: true } satisfies HookExecResult);
// @ts-expect-error only a block can request termination
void ({ kind: "noop", endsTurn: true } satisfies HookExecResult);
// @ts-expect-error a block that lets the turn continue omits the marker
void ({ kind: "block", endsTurn: false } satisfies HookExecResult);
void ({ kind: "block", reason: "operation refused" } satisfies HookExecResult);
void ({ kind: "block", reason: "blocked by policy", fromStderr: true } satisfies HookExecResult);

void ({
  kind: "mutate",
  updatedInput: { command: "check" },
  updatedToolOutput: { content: [{ type: "text", text: "checked" }] },
  updatedMCPToolOutput: [{ type: "text", text: "legacy" }],
  additionalContext: "review completed",
  permissionDecision: "allow",
  permissionDecisionReason: "safe operation",
} satisfies HookExecResult);
void ({ kind: "mutate", permissionDecision: "deny" } satisfies HookExecResult);
void ({ kind: "mutate", permissionDecision: "ask" } satisfies HookExecResult);
void ({ kind: "mutate", worktreePath: "/work/topic" } satisfies HookExecResult);
// @ts-expect-error the worktree path must be text
void ({ kind: "mutate", worktreePath: true } satisfies HookExecResult);
void ({ kind: "mutate", permissionDecision: "defer" } satisfies HookExecResult);

void ({ kind: "noop", additionalContext: "kept", systemMessage: "shown" } satisfies HookExecResult);
void ({
  kind: "block",
  reason: "denied",
  additionalContext: "kept",
  systemMessage: "shown",
} satisfies HookExecResult);
void ({ kind: "mutate", systemMessage: "shown" } satisfies HookExecResult);
void ({ kind: "stop", additionalContext: "kept", systemMessage: "shown" } satisfies HookExecResult);

void ({ kind: "stop" } satisfies HookExecResult);
void ({ kind: "stop", stopReason: "hook requested stop" } satisfies HookExecResult);

// @ts-expect-error a hook result always carries its discriminant
void ({ reason: "operation refused" } satisfies HookExecResult);
// @ts-expect-error hook results have a closed discriminant set
void ({ kind: "continue" } satisfies HookExecResult);
// @ts-expect-error mutation data does not identify an arm without its required kind
void ({ updatedInput: { command: "check" } } satisfies HookExecResult);
// @ts-expect-error block results cannot carry fields from the noop arm
void ({ kind: "block", suppressOutput: true } satisfies HookExecResult);
// @ts-expect-error the stderr marker is present only on a stderr reason
void ({ kind: "block", reason: "no echo", fromStderr: false } satisfies HookExecResult);
// @ts-expect-error a system message is text
void ({ kind: "noop", systemMessage: 7 } satisfies HookExecResult);
// @ts-expect-error permission decisions use the closed allow, deny, and ask vocabulary
void ({ kind: "mutate", permissionDecision: "prompt" } satisfies HookExecResult);

void ({ kind: "noop", postCompactRun: { succeeded: true, output: "" } } satisfies HookExecResult);
void ({
  kind: "block",
  reason: "not now",
  fromStderr: true,
  postCompactRun: { succeeded: false, output: "not now" },
} satisfies HookExecResult);
void ({
  kind: "mutate",
  postCompactRun: { succeeded: true, output: "{}" },
} satisfies HookExecResult);
void ({ kind: "stop", postCompactRun: { succeeded: true, output: "{}" } } satisfies HookExecResult);
// @ts-expect-error whether a PostCompact hook succeeded is a boolean
void ({ kind: "noop", postCompactRun: { succeeded: "yes", output: "" } } satisfies HookExecResult);

void ({ kind: "noop", failure: { kind: "exit", stderr: "boom" } } satisfies HookExecResult);
void ({
  kind: "noop",
  failure: { kind: "spawn", error: "spawn guard.sh ENOENT" },
} satisfies HookExecResult);
void ({ kind: "noop", failure: { kind: "run", error: "bad root" } } satisfies HookExecResult);
void ({
  kind: "noop",
  failure: { kind: "prompt", cause: "invalid-json" },
} satisfies HookExecResult);
// @ts-expect-error prompt failures accept only known causes
void ({ kind: "prompt", cause: "provider details" } satisfies HookFailure);
// @ts-expect-error a prompt failure cannot carry a raw provider error
void ({ kind: "prompt", cause: "provider-error", error: "private" } satisfies HookFailure);
void ({
  kind: "noop",
  failure: { kind: "agent", cause: "guard" },
} satisfies HookExecResult);
// @ts-expect-error agent failures only identify a known cause
void ({ kind: "agent", cause: "child response" } satisfies HookFailure);
// @ts-expect-error agent failures cannot include peer errors
void ({ kind: "agent", cause: "delegate", error: "private" } satisfies HookFailure);
void ({ kind: "noop", failure: { kind: "http", error: "HTTP 500" } } satisfies HookExecResult);
// @ts-expect-error an HTTP failure carries the error text
void ({ kind: "http" } satisfies HookFailure);
void ({
  kind: "noop",
  failure: { kind: "mcp", error: "MCP server 'ghost' not connected" },
} satisfies HookExecResult);
// @ts-expect-error an MCP tool failure carries the error text
void ({ kind: "mcp" } satisfies HookFailure);
void ({ kind: "exit", stderr: "" } satisfies HookFailure);
void ({
  kind: "noop",
  failure: { kind: "missing-script", stderr: "python3: can't open file" },
} satisfies HookExecResult);
// @ts-expect-error a missing script carries its stderr, not an error
void ({ kind: "missing-script", error: "gone" } satisfies HookFailure);
// @ts-expect-error a block decides something, so it carries no failure
void ({ kind: "block", failure: { kind: "exit", stderr: "boom" } } satisfies HookExecResult);
// @ts-expect-error a mutation decides something, so it carries no failure
void ({ kind: "mutate", failure: { kind: "exit", stderr: "boom" } } satisfies HookExecResult);
// @ts-expect-error a stop decides something, so it carries no failure
void ({ kind: "stop", failure: { kind: "exit", stderr: "boom" } } satisfies HookExecResult);
// @ts-expect-error a failed exit carries its stderr, not an error
void ({ kind: "exit", error: "boom" } satisfies HookFailure);
// @ts-expect-error a start failure carries its error, not stderr
void ({ kind: "spawn", stderr: "boom" } satisfies HookFailure);
// @ts-expect-error hook failures have a closed discriminant set
void ({ kind: "timeout", error: "boom" } satisfies HookFailure);

void ({ kind: "noop", succeeded: true } satisfies HookExecResult);
void ({ kind: "mutate", additionalContext: "set up", succeeded: true } satisfies HookExecResult);
// @ts-expect-error a run that is no success carries no mark
void ({ kind: "noop", succeeded: false } satisfies HookExecResult);
// @ts-expect-error a block is never the success that removes a once hook
void ({ kind: "block", succeeded: true } satisfies HookExecResult);
void ({ kind: "stop", succeeded: true } satisfies HookExecResult);
// @ts-expect-error a stop that is no success carries no mark
void ({ kind: "stop", succeeded: false } satisfies HookExecResult);
