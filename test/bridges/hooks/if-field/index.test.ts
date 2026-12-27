import assert from "node:assert/strict";
import { homedir } from "node:os";
import { test } from "node:test";

import {
  commandLimitFires,
  compileIfPredicate,
  ifFires,
  MATCH_ALL_IF,
  scriptLimitFires,
  type CompileIfPredicateContext,
  type IfPredicate,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";

import type {
  CompiledBashGlob,
  CompiledPathGlob,
  CompiledPowerShellGlob,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts";
import type { BucketAEvent } from "../../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import type { PiToolName } from "../../../../extensions/pi-claude-marketplace/domain/components/hook-tool-names.ts";
import type { McpToolIdentity } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import type {
  ExtensionContext,
  ToolCallEvent,
} from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Same<Left, Right> = [Left] extends [Right] ? ([Right] extends [Left] ? true : false) : false;
interface ExpectedCompileIfPredicateContext {
  readonly homedir: string;
  readonly cwd: string;
  readonly projectRoot: string;
}
type ExpectedIfPredicate =
  | { readonly kind: "match-all" }
  | { readonly kind: "tool-less-event" }
  | { readonly kind: "agent-call" }
  | { readonly kind: "no-call" }
  | {
      readonly kind: "bash";
      readonly piEvents: ReadonlySet<PiToolName>;
      readonly bashGlob: CompiledBashGlob;
    }
  | {
      readonly kind: "powershell";
      readonly piEvents: ReadonlySet<PiToolName>;
      readonly psGlob: CompiledPowerShellGlob;
    }
  | {
      readonly kind: "path-tool";
      readonly piEvents: ReadonlySet<PiToolName>;
      readonly pathGlob: CompiledPathGlob;
      readonly homedir: string;
    }
  | { readonly kind: "mcp-literal"; readonly toolName: string }
  | { readonly kind: "mcp-server-prefix"; readonly serverPrefix: string };

void (true satisfies Same<CompileIfPredicateContext, ExpectedCompileIfPredicateContext>);
void (true satisfies Same<IfPredicate, ExpectedIfPredicate>);
const typeEvidenceBashGlob = {
  raw: "git *",
  tokens: [],
  trailingWordBoundary: true,
  isCommandNameOnly: true,
  test: (_subcommand: string): boolean => true,
} satisfies CompiledBashGlob;
const typeEvidencePowerShellGlob = {
  raw: "Get-ChildItem *",
  tokens: [],
  trailingWordBoundary: true,
  isCommandNameOnly: true,
  test: (_subcommand: string): boolean => true,
} satisfies CompiledPowerShellGlob;
const typeEvidencePathGlob = {
  raw: "src/**",
  anchor: { kind: "cwd" },
  absoluteBase: "/workspace/plugin",
  tokens: [],
  testAbsolute: (_absolutePath: string): boolean => true,
} satisfies CompiledPathGlob;

void ({ kind: "match-all" } satisfies IfPredicate);
void ({ kind: "tool-less-event" } satisfies IfPredicate);
void ({ kind: "agent-call" } satisfies IfPredicate);
void ({ kind: "no-call" } satisfies IfPredicate);
void ({
  kind: "bash",
  piEvents: new Set<PiToolName>(["bash"]),
  bashGlob: typeEvidenceBashGlob,
} satisfies IfPredicate);
void ({
  kind: "powershell",
  piEvents: new Set<PiToolName>(["powershell"]),
  psGlob: typeEvidencePowerShellGlob,
} satisfies IfPredicate);
void ({
  kind: "path-tool",
  piEvents: new Set<PiToolName>(["read"]),
  pathGlob: typeEvidencePathGlob,
  homedir: "/home/user",
} satisfies IfPredicate);
void ({ kind: "mcp-literal", toolName: "mcp__files__read" } satisfies IfPredicate);
void ({ kind: "mcp-server-prefix", serverPrefix: "mcp__files__" } satisfies IfPredicate);

// @ts-expect-error match-all predicates do not carry Bash metadata
void ({ kind: "match-all", bashGlob: typeEvidenceBashGlob } satisfies IfPredicate);
// @ts-expect-error Bash predicates require their compiled glob
void ({ kind: "bash", piEvents: new Set<PiToolName>(["bash"]) } satisfies IfPredicate);
// @ts-expect-error PowerShell predicates require their compiled glob
void ({ kind: "powershell", piEvents: new Set<PiToolName>(["powershell"]) } satisfies IfPredicate);
void ({
  kind: "path-tool",
  // @ts-expect-error path-tool predicates reject names outside Pi's tool vocabulary
  piEvents: new Set(["delete"]),
  pathGlob: typeEvidencePathGlob,
  homedir: "/home/user",
} satisfies IfPredicate);
// @ts-expect-error MCP literal predicates require toolName rather than serverPrefix
void ({ kind: "mcp-literal", serverPrefix: "mcp__files__" } satisfies IfPredicate);
// @ts-expect-error MCP server-prefix predicates require serverPrefix rather than toolName
void ({ kind: "mcp-server-prefix", toolName: "mcp__files__read" } satisfies IfPredicate);
// @ts-expect-error the predicate vocabulary has exactly nine discriminants
void ({ kind: "unknown" } satisfies IfPredicate);

const AGENT_CALL_TOOL: McpToolIdentity = {
  piName: "subagent",
  builtinServer: undefined,
  agentCall: true,
};
const FOREIGN_SUBAGENT_TOOL: McpToolIdentity = { piName: "subagent", builtinServer: undefined };
const BASH_TOOL: McpToolIdentity = { piName: "bash", builtinServer: undefined };

test("compiles and evaluates a Read path declaration", () => {
  // arrange
  const declaration = "Read(src/**)";
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const toolEvent = {
    type: "tool_call",
    toolCallId: "call-read-source",
    toolName: "read",
    input: { path: "src/runtime.ts", offset: 2, limit: 4 },
  } satisfies ToolCallEvent;
  const extensionContext = {
    cwd: compileContext.cwd,
    mode: "print",
  } satisfies Pick<ExtensionContext, "cwd" | "mode">;
  const expectedOutcome = {
    predicate: {
      kind: "path-tool",
      piEvents: ["read"],
      pathGlob: {
        raw: "src/**",
        anchor: { kind: "cwd" },
        absoluteBase: "/workspace/plugin",
        tokens: [{ kind: "literal", text: "src" }],
      },
      homedir: compileContext.homedir,
    },
    fires: true,
  };

  // act
  const predicate = compileIfPredicate(declaration, "PreToolUse", compileContext);
  const fires = ifFires(predicate, toolEvent, extensionContext as ExtensionContext, "PreToolUse");

  // assert
  if (predicate.kind !== "path-tool") {
    assert.fail(`expected path-tool predicate, received ${predicate.kind}`);
  }

  assert.deepStrictEqual(
    {
      predicate: {
        kind: predicate.kind,
        piEvents: [...predicate.piEvents],
        pathGlob: {
          raw: predicate.pathGlob.raw,
          anchor: predicate.pathGlob.anchor,
          absoluteBase: predicate.pathGlob.absoluteBase,
          tokens: predicate.pathGlob.tokens,
        },
        homedir: predicate.homedir,
      },
      fires,
    },
    expectedOutcome,
  );
});

for (const { requested, fires } of [
  { requested: "~/secret/a.txt", fires: true },
  { requested: "/home/plugin-user/secret/a.txt", fires: true },
  { requested: "~/open/a.txt", fires: false },
]) {
  test(`D-61-03: Read(~/secret/**) reads ~ in ${requested} as the home folder that it was compiled with (${fires})`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = {
      cwd: compileContext.cwd,
      mode: "print",
    } satisfies Pick<ExtensionContext, "cwd" | "mode">;
    const predicate = compileIfPredicate("Read(~/secret/**)", "PreToolUse", compileContext);

    // act
    const matched = ifFires(
      predicate,
      {
        type: "tool_call",
        toolCallId: "call-read-home",
        toolName: "read",
        input: { path: requested },
      } satisfies ToolCallEvent,
      extensionContext as ExtensionContext,
      "PreToolUse",
    );

    // assert
    assert.strictEqual(matched, fires);
  });
}

test("compiles known command and path-tool prefixes in stable row order", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const rows = [
    { declaration: "Bash(git *)", event: "PreToolUse" },
    { declaration: "PowerShell(Get-ChildItem *)", event: "PreToolUse" },
    { declaration: "Read(src/**)", event: "PreToolUse" },
    { declaration: "Edit(src/**)", event: "PostToolUse" },
    { declaration: "Write(src/**)", event: "PostToolUseFailure" },
  ] as const satisfies ReadonlyArray<{
    readonly declaration: string;
    readonly event: BucketAEvent;
  }>;
  const expected = [
    {
      declaration: "Bash(git *)",
      kind: "bash",
      piEvents: ["bash"],
      raw: "git *",
      trailingWordBoundary: true,
      isCommandNameOnly: true,
    },
    {
      declaration: "PowerShell(Get-ChildItem *)",
      kind: "powershell",
      piEvents: ["powershell"],
      raw: "Get-ChildItem *",
      trailingWordBoundary: true,
      isCommandNameOnly: true,
    },
    {
      declaration: "Read(src/**)",
      kind: "path-tool",
      piEvents: ["read"],
      raw: "src/**",
      trailingWordBoundary: undefined,
      isCommandNameOnly: undefined,
    },
    {
      declaration: "Edit(src/**)",
      kind: "path-tool",
      piEvents: ["edit"],
      raw: "src/**",
      trailingWordBoundary: undefined,
      isCommandNameOnly: undefined,
    },
    {
      declaration: "Write(src/**)",
      kind: "path-tool",
      piEvents: ["write"],
      raw: "src/**",
      trailingWordBoundary: undefined,
      isCommandNameOnly: undefined,
    },
  ];

  // act
  const compiledRows = rows.map(({ declaration, event }) => {
    const predicate = compileIfPredicate(declaration, event, compileContext);
    if (predicate.kind === "bash") {
      return {
        declaration,
        kind: predicate.kind,
        piEvents: [...predicate.piEvents],
        raw: predicate.bashGlob.raw,
        trailingWordBoundary: predicate.bashGlob.trailingWordBoundary,
        isCommandNameOnly: predicate.bashGlob.isCommandNameOnly,
      };
    }

    if (predicate.kind === "powershell") {
      return {
        declaration,
        kind: predicate.kind,
        piEvents: [...predicate.piEvents],
        raw: predicate.psGlob.raw,
        trailingWordBoundary: predicate.psGlob.trailingWordBoundary,
        isCommandNameOnly: predicate.psGlob.isCommandNameOnly,
      };
    }

    if (predicate.kind === "path-tool") {
      return {
        declaration,
        kind: predicate.kind,
        piEvents: [...predicate.piEvents],
        raw: predicate.pathGlob.raw,
        trailingWordBoundary: undefined,
        isCommandNameOnly: undefined,
      };
    }

    return { declaration, kind: predicate.kind };
  });

  // assert
  assert.deepStrictEqual(compiledRows, expected);
});

// The tools that each path rule fires on, for a file under `src` and under `lib/src`.
const pathRuleRows = [
  { prefix: "Read", mode: "if", here: ["read"], below: [] },
  {
    prefix: "Read",
    mode: "deny",
    here: ["read", "grep", "find", "ls", "edit", "write"],
    below: ["read", "grep", "find", "ls", "edit", "write"],
  },
  { prefix: "Edit", mode: "if", here: ["edit"], below: [] },
  { prefix: "Edit", mode: "deny", here: ["edit", "write"], below: ["edit", "write"] },
  { prefix: "Write", mode: "if", here: ["write"], below: [] },
  { prefix: "Write", mode: "deny", here: ["write"], below: ["write"] },
] as const;

for (const { prefix, mode, here, below } of pathRuleRows) {
  test(`D-CPL4-09: ${prefix}(src/**) in the mode ${mode} fires on [${here.join(", ")}] under src and [${below.join(", ")}] under lib/src`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
    const toolNames = ["bash", "read", "grep", "find", "ls", "edit", "write"];
    const predicate = compileIfPredicate(`${prefix}(src/**)`, "PreToolUse", compileContext, {
      mode,
    });
    const firesOn = (path: string): string[] =>
      toolNames.filter((toolName) =>
        ifFires(predicate, { toolName, input: { path } }, extensionContext, "PreToolUse"),
      );

    // act
    const fired = { here: firesOn("src/a.ts"), below: firesOn("lib/src/a.ts") };

    // assert
    assert.deepStrictEqual(fired, { here, below });
  });
}

for (const { prefix, mode, here } of pathRuleRows) {
  test(`D-CPL4-09: ${prefix}() fires on every call of ${here.join(", ")} in the mode ${mode}`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
    const toolNames = ["bash", "read", "grep", "find", "ls", "edit", "write"];
    const predicate = compileIfPredicate(`${prefix}()`, "PreToolUse", compileContext, { mode });

    // act
    const fired = toolNames.filter((toolName) =>
      ifFires(
        predicate,
        { toolName, input: { path: "/elsewhere/a.ts" } },
        extensionContext,
        "PreToolUse",
      ),
    );

    // assert
    assert.deepStrictEqual(fired, here);
  });
}

test("partitions empty, unknown-prefix, and MCP boundary declarations", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const rows = [
    { declaration: "  \t ", event: "PreToolUse", reason: "empty" },
    { declaration: "Grep(src/**)", event: "PreToolUse", reason: "unknown prefix" },
    { declaration: "Cd(/tmp)", event: "PreToolUse", reason: "unsupported tool prefix" },
    { declaration: "plain", event: "PreToolUse", reason: "unrecognized shape" },
    { declaration: "mcp____tool", event: "PreToolUse", reason: "underscore server prefix" },
    { declaration: "mcp__server__", event: "PreToolUse", reason: "trailing underscore prefix" },
    { declaration: "mcp__bad.server__tool", event: "PreToolUse", reason: "invalid server" },
    { declaration: "mcp__server__bad.tool", event: "PreToolUse", reason: "invalid tool" },
    { declaration: "mcp__", event: "PreToolUse", reason: "empty server prefix" },
    { declaration: "mcp__bad.server", event: "PreToolUse", reason: "invalid server prefix" },
  ] as const satisfies ReadonlyArray<{
    readonly declaration: string;
    readonly event: BucketAEvent;
    readonly reason: string;
  }>;
  const expected = [
    { declaration: "  \t ", event: "PreToolUse", reason: "empty", predicate: MATCH_ALL_IF },
    {
      declaration: "Grep(src/**)",
      event: "PreToolUse",
      reason: "unknown prefix",
      predicate: MATCH_ALL_IF,
    },
    {
      declaration: "Cd(/tmp)",
      event: "PreToolUse",
      reason: "unsupported tool prefix",
      predicate: MATCH_ALL_IF,
    },
    {
      declaration: "plain",
      event: "PreToolUse",
      reason: "unrecognized shape",
      predicate: MATCH_ALL_IF,
    },
    {
      declaration: "mcp____tool",
      event: "PreToolUse",
      reason: "underscore server prefix",
      predicate: { kind: "mcp-server-prefix", serverPrefix: "mcp____tool__" },
    },
    {
      declaration: "mcp__server__",
      event: "PreToolUse",
      reason: "trailing underscore prefix",
      predicate: { kind: "mcp-server-prefix", serverPrefix: "mcp__server____" },
    },
    {
      declaration: "mcp__bad.server__tool",
      event: "PreToolUse",
      reason: "invalid server",
      predicate: MATCH_ALL_IF,
    },
    {
      declaration: "mcp__server__bad.tool",
      event: "PreToolUse",
      reason: "invalid tool",
      predicate: MATCH_ALL_IF,
    },
    {
      declaration: "mcp__",
      event: "PreToolUse",
      reason: "empty server prefix",
      predicate: MATCH_ALL_IF,
    },
    {
      declaration: "mcp__bad.server",
      event: "PreToolUse",
      reason: "invalid server prefix",
      predicate: MATCH_ALL_IF,
    },
  ];

  // act
  const compiledRows = rows.map(({ declaration, event, reason }) => ({
    declaration,
    event,
    reason,
    predicate: compileIfPredicate(declaration, event, compileContext),
  }));

  // assert
  assert.deepStrictEqual(compiledRows, expected);
  assert.strictEqual(compiledRows[0]?.predicate, MATCH_ALL_IF);
  assert.strictEqual(compiledRows[1]?.predicate, MATCH_ALL_IF);
  assert.strictEqual(compiledRows[2]?.predicate, MATCH_ALL_IF);
  assert.strictEqual(compiledRows[3]?.predicate, MATCH_ALL_IF);
  assert.strictEqual(compiledRows[6]?.predicate, MATCH_ALL_IF);
  assert.strictEqual(compiledRows[7]?.predicate, MATCH_ALL_IF);
  assert.strictEqual(compiledRows[8]?.predicate, MATCH_ALL_IF);
  assert.strictEqual(compiledRows[9]?.predicate, MATCH_ALL_IF);
});

for (const event of [
  "SessionStart",
  "SessionEnd",
  "UserPromptSubmit",
  "PreCompact",
  "PostCompact",
  "Stop",
  "StopFailure",
  "UserPromptExpansion",
  "PostModelSwitch",
  "SubagentStart",
  "SubagentStop",
  "Notification",
] as const satisfies readonly BucketAEvent[]) {
  test(`D-CF5-23: compiles an if condition on ${event} to a predicate that never fires`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;

    // act
    const predicate = compileIfPredicate("Bash(echo *)", event, compileContext);
    const fires = ifFires(predicate, { reason: "startup" }, extensionContext, event);

    // assert
    assert.deepStrictEqual(
      { predicate, fires },
      { predicate: { kind: "tool-less-event" }, fires: false },
    );
  });
}

test("D-CF5-23: compiles a blank if condition on a session event to match-all", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;

  // act
  const predicate = compileIfPredicate("  ", "SessionStart", compileContext);

  // assert
  assert.strictEqual(predicate, MATCH_ALL_IF);
});

test("compiles MCP literals and both server-prefix forms exactly", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const declarations = ["mcp__files__read", "mcp__files", "mcp__files__*"] as const;
  const expected = [
    { kind: "mcp-literal", toolName: "mcp__files__read" },
    { kind: "mcp-server-prefix", serverPrefix: "mcp__files__" },
    { kind: "mcp-server-prefix", serverPrefix: "mcp__files__" },
  ];

  // act
  const compiledPredicates = declarations.map((declaration) =>
    compileIfPredicate(declaration, "PreToolUse", compileContext),
  );

  // assert
  assert.deepStrictEqual(compiledPredicates, expected);
});

test("writes each fall-open line of a compile to the log it is given", () => {
  // arrange
  const lines: string[] = [];
  const compileContext = {
    homedir: "/home/plugin-user",
    get cwd(): string {
      throw new Error("case-owned path compiler failure");
    },
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const log = (line: string): void => {
    lines.push(line);
  };

  // act
  const predicates = [
    compileIfPredicate(" ", "PreToolUse", compileContext, { log }),
    compileIfPredicate("Bash(x)", "SessionStart", compileContext, { log }),
    compileIfPredicate("Bash(git push", "PreToolUse", compileContext, { log }),
    compileIfPredicate("Read(src/**)", "PreToolUse", compileContext, { log }),
    compileIfPredicate("Grep(TODO)", "PreToolUse", compileContext, { log }),
  ];

  // assert
  assert.deepStrictEqual(predicates, [
    MATCH_ALL_IF,
    { kind: "tool-less-event" },
    MATCH_ALL_IF,
    MATCH_ALL_IF,
    MATCH_ALL_IF,
  ]);
  assert.deepStrictEqual(lines, [
    "compileIfPredicate: empty if value on PreToolUse; falling open",
    'compileIfPredicate: if value "Bash(x)" on non-tool event SessionStart; the hook never runs',
    'compileIfPredicate: unrecognized if shape "Bash(git push"; falling open',
    'compileIfPredicate: Read path glob compile failed for "Read(src/**)": case-owned path compiler failure; falling open',
    'compileIfPredicate: unsupported prefix "Grep" in "Grep(TODO)"; falling open',
  ]);
});

test("falls open when path predicate compilation throws", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    get cwd(): string {
      throw new Error("case-owned path compiler failure");
    },
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;

  // act
  const predicate = compileIfPredicate("Read(src/**)", "PreToolUse", compileContext);

  // assert
  assert.strictEqual(predicate, MATCH_ALL_IF);
});

test("evaluates Bash matches, misses, and missing commands independently", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const predicate = compileIfPredicate("Bash(git push *)", "PreToolUse", compileContext);
  const rows = [
    { name: "known command", event: { toolName: "bash", input: { command: "git push origin" } } },
    { name: "non-matching command", event: { toolName: "bash", input: { command: "git status" } } },
    { name: "empty command", event: { toolName: "bash", input: { command: "" } } },
    { name: "missing command", event: { toolName: "bash", input: {} } },
    { name: "non-string command", event: { toolName: "bash", input: { command: 42 } } },
  ] as const;
  const expected = [
    { name: "known command", fires: true },
    { name: "non-matching command", fires: false },
    { name: "empty command", fires: false },
    { name: "missing command", fires: false },
    { name: "non-string command", fires: false },
  ];

  // act
  const outcomes = rows.map(({ name, event }) => ({
    name,
    fires: ifFires(predicate, event, extensionContext, "PreToolUse"),
  }));

  // assert
  assert.deepStrictEqual(outcomes, expected);
});

for (const { command, limit, script, hook } of [
  { command: "rm a", limit: true, script: false, hook: true },
  { command: "rm", limit: true, script: false, hook: true },
  { command: "(rm a)", limit: true, script: false, hook: true },
  { command: "{ rm a; }", limit: true, script: false, hook: true },
  { command: "if true; then rm a; fi", limit: true, script: false, hook: true },
  { command: "for f in a; do rm $f; done", limit: true, script: false, hook: true },
  { command: "while false; do rm a; done", limit: true, script: false, hook: true },
  { command: "until true; do rm a; done", limit: true, script: false, hook: true },
  { command: "case x in x) rm a;; esac", limit: true, script: false, hook: true },
  { command: "f() { rm a; }", limit: true, script: false, hook: true },
  { command: "! rm a", limit: true, script: false, hook: true },
  { command: "FOO=1 rm a", limit: true, script: false, hook: true },
  { command: 'FOO="a b" rm a', limit: true, script: false, hook: true },
  { command: "env rm a", limit: true, script: false, hook: true },
  { command: "env -i rm a", limit: true, script: false, hook: true },
  { command: "env -u X rm a", limit: true, script: false, hook: true },
  { command: "env FOO=1 rm a", limit: true, script: false, hook: true },
  { command: "/usr/bin/env rm a", limit: true, script: false, hook: true },
  { command: "sudo rm a", limit: true, script: false, hook: true },
  { command: "sudo -u root rm a", limit: true, script: false, hook: true },
  { command: "sudo -n rm a", limit: true, script: false, hook: true },
  { command: "sudo env FOO=1 rm a", limit: true, script: false, hook: true },
  { command: "command rm a", limit: true, script: false, hook: true },
  { command: "command -p rm a", limit: true, script: false, hook: true },
  { command: "command -v rm", limit: false, script: false, hook: false },
  { command: "exec rm a", limit: true, script: false, hook: true },
  { command: "exec -a x rm a", limit: true, script: false, hook: true },
  { command: "time rm a", limit: true, script: false, hook: true },
  { command: "nice -n 5 rm a", limit: true, script: false, hook: true },
  { command: "nohup rm a", limit: true, script: false, hook: true },
  { command: "timeout 5 rm a", limit: true, script: false, hook: true },
  { command: "rm\ta", limit: true, script: false, hook: true },
  { command: "rm  a", limit: true, script: false, hook: true },
  { command: "/bin/rm a", limit: true, script: false, hook: false },
  { command: "./rm a", limit: true, script: false, hook: false },
  { command: "eval rm a", limit: false, script: false, hook: false },
  { command: "sh -c 'rm a'", limit: false, script: true, hook: false },
  { command: "r''m a", limit: true, script: false, hook: true },
  { command: '"rm" a', limit: true, script: false, hook: true },
  { command: "R=rm; $R a", limit: true, script: false, hook: true },
  { command: "\\rm a", limit: true, script: false, hook: true },
  { command: "\\\\rm a", limit: true, script: false, hook: true },
  { command: "r\\m a", limit: true, script: false, hook: true },
  { command: "'r'm a", limit: true, script: false, hook: true },
  { command: 'R=rm; "$R" a', limit: true, script: false, hook: true },
  { command: "R=ls; $R a", limit: false, script: false, hook: false },
  { command: "$R a", limit: false, script: false, hook: true },
  { command: "${R} a", limit: false, script: false, hook: true },
  { command: "R=rm; echo $R", limit: false, script: false, hook: false },
  { command: "echo $R", limit: false, script: false, hook: false },
  { command: "$(echo rm) a", limit: false, script: false, hook: true },
  { command: "$'rm' a", limit: false, script: false, hook: true },
  { command: 'bash -c "$X"', limit: false, script: false, hook: true },
  { command: "bash -c 'rm a'", limit: false, script: true, hook: false },
  { command: "bash -lc 'rm a'", limit: false, script: true, hook: false },
  { command: "zsh -c 'rm a'", limit: false, script: true, hook: false },
  { command: "dash -c 'rm a'", limit: false, script: true, hook: false },
  { command: "ksh -c 'rm a'", limit: false, script: true, hook: false },
  { command: "/bin/sh -c 'rm a'", limit: false, script: true, hook: false },
  { command: "sh -xc 'rm a'", limit: false, script: true, hook: false },
  { command: "env sh -c 'rm a'", limit: false, script: true, hook: false },
  { command: 'sh -c "rm a"', limit: false, script: true, hook: false },
  { command: "sh -c 'rm a' x", limit: false, script: true, hook: false },
  { command: "bash -c 'echo ok; rm a'", limit: false, script: true, hook: false },
  { command: "fish -c 'rm a'", limit: false, script: false, hook: false },
  { command: "sh -c 'echo ok'", limit: false, script: false, hook: false },
  { command: "sh -c 'ls a'", limit: false, script: false, hook: false },
  { command: "echo ok", limit: false, script: false, hook: false },
]) {
  test(`D-RG5-04: the rule Bash(rm *) judges ${JSON.stringify(command)} as a limit (${limit}), in a shell script (${script}), and as an if condition (${hook})`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
    const predicate = compileIfPredicate("Bash(rm *)", "PreToolUse", compileContext);
    const event = { toolName: "bash", input: { command } };

    // act
    const judged = {
      limit: commandLimitFires(predicate, event, extensionContext),
      script: scriptLimitFires(predicate, event),
      hook: ifFires(predicate, event, extensionContext, "PreToolUse"),
    };

    // assert
    assert.deepStrictEqual(judged, { limit, script, hook });
  });
}

for (const { command, script } of [
  { command: "sh -c 'rm a; ls a'", script: true },
  { command: "sh -c 'rmdir a; ls a'", script: true },
  { command: "sh -c 'ls a; /bin/rm a'", script: true },
  { command: "sh -c 'rm -f a && ls a'", script: true },
  { command: "sh -c \"sh -c 'rm a'; ls a\"", script: true },
  { command: "sh -c 'echo rm; ls a'", script: false },
  { command: "sh -c 'ls a' rm", script: false },
  { command: "sh -c 'ls a'", script: false },
]) {
  test(`D-RG5-04: the limit Bash(ls *) judges the shell script of ${JSON.stringify(command)} (${script}) only when the script removes a file`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const predicate = compileIfPredicate("Bash(ls *)", "PreToolUse", compileContext);
    const event = { toolName: "bash", input: { command } };

    // act
    const refused = scriptLimitFires(predicate, event);

    // assert
    assert.strictEqual(refused, script);
  });
}

for (const { command, hook } of [
  { command: "$R a", hook: true },
  { command: "$'git' a", hook: true },
  { command: "$(echo git) a", hook: true },
  { command: 'bash -c "$X"', hook: true },
  { command: "eval $X", hook: true },
  { command: "R=git; $R a", hook: true },
  { command: "git a", hook: true },
  { command: "R=ls; $R a", hook: false },
  { command: "echo $R", hook: false },
  { command: "sh -c 'git a'", hook: false },
  { command: "eval git a", hook: false },
]) {
  test(`D-RG5-04: the if condition Bash(git *) judges ${JSON.stringify(command)} (${hook}), with every command whose name or code cannot be read`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
    const predicate = compileIfPredicate("Bash(git *)", "PreToolUse", compileContext);
    const event = { toolName: "bash", input: { command } };

    // act
    const fires = ifFires(predicate, event, extensionContext, "PreToolUse");

    // assert
    assert.strictEqual(fires, hook);
  });
}

for (const { rule, command, limit } of [
  { rule: "git push *", command: "echo $HOME", limit: false },
  { rule: "git push *", command: "echo '$HOME'", limit: false },
  { rule: "git push *", command: "ls $(pwd)", limit: false },
  { rule: "git push *", command: "docker run --rm -v $(pwd):/w img", limit: false },
  { rule: "git push *", command: "x=$(mktemp) && cat $x", limit: false },
  { rule: "git push *", command: "sh -c 'rm a; echo $HOME'", limit: false },
  { rule: "git push *", command: "git push origin x", limit: true },
  { rule: "rm a", command: "$R a", limit: false },
  { rule: "rm a", command: "rm a", limit: true },
]) {
  test(`D-RG5-04: the limit Bash(${rule}) judges ${JSON.stringify(command)} (${limit}) by its rule alone, whatever expansion the command holds`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
    const predicate = compileIfPredicate(`Bash(${rule})`, "PreToolUse", compileContext);
    const event = { toolName: "bash", input: { command } };

    // act
    const refused =
      commandLimitFires(predicate, event, extensionContext) || scriptLimitFires(predicate, event);

    // assert
    assert.strictEqual(refused, limit);
  });
}

// Claude Code's verdicts, for a tool limit and for a hook's `if` with the same
// rule. A row leaves out a verdict that is not known.
const CLAUDE_CODE_VERDICTS: ReadonlyArray<{
  readonly rule: string;
  readonly command: string;
  readonly limit?: boolean;
  readonly hook?: boolean;
}> = [
  {
    rule: "rm *",
    command:
      "git commit -m \"$(cat <<'EOF'\nfix: rename the helper\n\n`helper` now takes a path.\nEOF\n)\"",
    limit: false,
    hook: false,
  },
  {
    rule: "rm *",
    command: "git commit -m \"$(cat <<'EOF'\nfix: price\n\n$5 per seat\nEOF\n)\"",
    limit: false,
    hook: false,
  },
  {
    rule: "rm *",
    command: "cat > f1.md <<'EOF'\n# Title\n\n`npm test` runs the tests.\n$5 per seat\nEOF",
    limit: false,
    hook: false,
  },
  { rule: "rm *", command: "cat > f2.txt <<'EOF'\nrm a\nEOF", limit: false, hook: false },
  { rule: "rm *", command: "cat > f3.txt <<EOF\nrm a\nEOF", limit: false, hook: true },
  { rule: "rm *", command: "cat > f4.txt <<EOF\n$(rm a)\nEOF", limit: true, hook: true },
  { rule: "rm *", command: "cat > f5.txt <<'EOF'\n$(rm a)\nEOF", limit: false, hook: false },
  {
    rule: "rm *",
    command: "git commit -m 'docs: open it with `$EDITOR`'",
    limit: false,
    hook: false,
  },
  { rule: "rm *", command: "grep -rn '`$x`' .", limit: false, hook: false },
  { rule: "rm *", command: "files=($(ls *.txt)); echo ${#files[@]}", limit: false, hook: true },
  { rule: "rm *", command: 'args=("$1" "$2"); echo ok', limit: false, hook: true },
  { rule: "rm *", command: "# clean up, don't keep build\nrm -rf build", limit: true, hook: true },
  { rule: "rm *", command: "echo a; # don't\nrm -rf b", limit: true, hook: true },
  { rule: "rm *", command: "echo ok # ; rm a", limit: false, hook: false },
  { rule: "rm *", command: ">out rm a", limit: true, hook: true },
  { rule: "rm *", command: "2>/dev/null rm a", limit: true, hook: true },
  { rule: "rm *", command: "<in rm a", limit: true, hook: true },
  { rule: "rm *", command: "2>&1 rm a", limit: true, hook: true },
  { rule: "rm *", command: "sudo \\\n  rm -rf build", limit: true, hook: true },
  { rule: "rm *", command: "r\\\nm a", limit: false, hook: true },
  { rule: "rm *", command: "env - rm a", limit: true, hook: true },
  { rule: "rm *", command: "sudo -iu root rm a", limit: true, hook: true },
  { rule: "rm *", command: "function f { rm a; }; f", limit: true, hook: true },
  { rule: "rm *", command: "command -pv rm", limit: false, hook: false },
  { rule: "rm *", command: "R=rm; (R=ls); $R a", limit: false, hook: true },
  { rule: "rm *", command: "R=rm | true; $R a", limit: false, hook: true },
  { rule: "rm *", command: "export R=rm; $R a", limit: true, hook: true },
  {
    rule: "rm *",
    command: "cat <<'EOF' > n.txt\nRemember: don't rm anything\nEOF\nrm -rf build",
    limit: true,
    hook: true,
  },
  { rule: "rm *", command: "cat <<EOF\nit's\nEOF\nrm a", limit: true, hook: true },
  { rule: "rm *", command: "cat <(rm a)", limit: true, hook: true },
  { rule: "rm *", command: "echo $'it\\'s'; rm a", limit: true, hook: true },
  { rule: "rm *", command: "if true; then R=rm; else R=ls; fi; $R a", limit: false, hook: true },
  { rule: "rm *", command: "R=ls; R=rm; $R a", limit: false, hook: true },
  { rule: "rm *", command: "{ R=rm; }; $R a", limit: false, hook: true },
  { rule: "rm *", command: "true && R=rm; $R a", limit: false, hook: true },
  { rule: "rm *", command: "coproc rm a", limit: false, hook: false },
  { rule: "rm *", command: "builtin rm a", limit: true, hook: true },
  { rule: "rm *", command: "cat <<-EOF\n\trm a\n\tEOF", limit: false, hook: true },
  { rule: "rm *", command: "cat <<A <<B\nx\nA\nrm a\nB", limit: true, hook: true },
  { rule: "rm *", command: 'echo "${x:-$(rm a)}"', limit: true, hook: true },
  { rule: "rm *", command: "echo $(( 1 + 2 )); ls", limit: false, hook: false },
  { rule: "rm *", command: "x=1 rm a 2>/dev/null", limit: true, hook: true },
  { rule: "rm *", command: "rm a >/dev/null 2>&1", limit: true, hook: true },
  { rule: "rm *", command: "echo ok", limit: false, hook: false },
  { rule: "git push *", command: "echo $HOME", limit: false, hook: false },
  { rule: "git push *", command: "ls $(pwd)", limit: false, hook: true },
  { rule: "git push *", command: "echo '$HOME'", limit: false, hook: false },
  { rule: "git push *", command: "x=$(mktemp) && cat $x", limit: false, hook: true },
  { rule: "git push *", command: "echo `pwd`", limit: false, hook: true },
  { rule: "git push *", command: "R=git; $R push", limit: true, hook: true },
  { rule: "git push *", command: "$R a", limit: false, hook: true },
  { rule: "git push *", command: "git push origin x", limit: true, hook: true },
  { rule: "git push *", command: "echo ok", limit: false, hook: false },
  { rule: "git push *", command: "echo ${HOME}", limit: false, hook: true },
  { rule: "rm *", command: "cat <<EOF\nhello\nEOF", limit: false, hook: true },
  { rule: "rm *", command: "cat <<EOF\nhello $HOME\nEOF", limit: false, hook: true },
  { rule: "rm *", command: "cat <<EOF\n$(pwd)\nEOF", limit: false, hook: true },
  { rule: "rm *", command: "cat <<'A' <<'B'\nx\nA\nrm a\nB", limit: true, hook: true },
  { rule: "rm *", command: "cat <<A <<B\nx\nA\ny\nB", limit: false, hook: true },
  { rule: "rm *", command: "cat <<'A' <<'B'\nx\nA\ny\nB", limit: false, hook: true },
  { rule: "rm *", command: "cat <<EOF && rm b\nx\nEOF", limit: true, hook: true },
  { rule: "rm *", command: "echo $(cat <<'EOF'\nrm a\nEOF\n)", limit: false, hook: true },
  { rule: "rm *", command: "x=(a b); rm a", limit: true, hook: true },
  { rule: "rm *", command: "$R a; rm b", limit: true, hook: true },
  { rule: "rm *", command: "r\\\nm a; rm b", limit: true, hook: true },
  { rule: "rm *", command: "\\\nrm a", limit: true, hook: true },
  { rule: "rm *", command: "R=rm; R=rm; $R a", limit: true, hook: true },
  { rule: "rm *", command: "R=rm; echo $R; $R a", limit: true, hook: true },
  { rule: "rm *", command: "declare R=rm; $R a", limit: true, hook: true },
  { rule: "rm *", command: "readonly R=rm; $R a", limit: true, hook: true },
  { rule: "rm *", command: "local R=rm; $R a", limit: true, hook: true },
  { rule: "rm *", command: "R=rm; export R; $R a", limit: true, hook: true },
  { rule: "rm *", command: "export A=1 R=rm; $R a", limit: true, hook: true },
  { rule: "rm *", command: "exec 3>&1; rm a", limit: true, hook: true },
  { rule: "rm *", command: "ls $(pwd)", limit: false, hook: false },
  { rule: "rm *", command: "echo ${HOME}", limit: false, hook: true },
  { rule: "rm *", command: "echo `pwd`", limit: false, hook: false },
  { rule: "rm *", command: "echo $HOME", limit: false, hook: false },
  { rule: "rm *", command: 'echo "$(date)"', limit: false, hook: false },
  { rule: "rm *", command: "echo $((1+2))", limit: false, hook: false },
  { rule: "rm *", command: 'echo "${HOME}"', limit: false, hook: true },
  { rule: "rm *", command: "echo '${HOME}'", limit: false, hook: false },
  { rule: "rm *", command: "echo '$(pwd)'", limit: false, hook: false },
  { rule: "rm *", command: "diff <(ls) <(ls)", limit: false, hook: true },
  { rule: "rm *", command: 'cat <<<"$(pwd)"', limit: false, hook: true },
  { rule: "rm *", command: "echo $'a\\nb'", limit: false, hook: true },
  { rule: "rm *", command: "for R in rm; do :; done; $R a", limit: false, hook: true },
  { rule: "rm *", command: "f() { R=rm; }; f; $R a", limit: false, hook: true },
  { rule: "rm *", command: "R=rm; $R a | cat", limit: true, hook: true },
  { rule: "rm *", command: "R=rm & $R a", limit: false, hook: true },
  { rule: "rm *", command: "echo a\\\\\nrm b", limit: true, hook: true },
  { rule: "rm *", command: "[[ $x =~ ^(a|b)$ ]] && rm a", limit: true, hook: true },
  { rule: "rm *", command: "(( 1 + 1 )) && rm a", limit: true, hook: true },
  { rule: "rm *", command: "rm !(keep)", limit: true, hook: true },
  { rule: "git push *", command: "cat <<EOF\nhello\nEOF", hook: true },
  { rule: "git push *", command: "cat <<EOF\nhello $HOME\nEOF", hook: true },
  { rule: "git push *", command: "cat <<EOF\n$(pwd)\nEOF", hook: true },
  { rule: "git push *", command: "cat <<'A' <<'B'\nx\nA\nrm a\nB", hook: true },
  { rule: "git push *", command: "cat <<A <<B\nx\nA\ny\nB", hook: true },
  { rule: "git push *", command: "cat <<'A' <<'B'\nx\nA\ny\nB", hook: true },
  { rule: "git push *", command: "cat <<EOF && rm b\nx\nEOF", hook: true },
  { rule: "git push *", command: "echo $(cat <<'EOF'\nrm a\nEOF\n)", hook: true },
  { rule: "git push *", command: "x=(a b); rm a", hook: true },
  { rule: "git push *", command: "$R a; rm b", hook: true },
  { rule: "git push *", command: "r\\\nm a; rm b", hook: true },
  { rule: "git push *", command: "\\\nrm a", hook: true },
  { rule: "git push *", command: "R=rm; R=rm; $R a", hook: false },
  { rule: "git push *", command: "R=rm; echo $R; $R a", hook: false },
  { rule: "git push *", command: "declare R=rm; $R a", hook: false },
  { rule: "git push *", command: "readonly R=rm; $R a", hook: false },
  { rule: "git push *", command: "local R=rm; $R a", hook: true },
  { rule: "git push *", command: "R=rm; export R; $R a", hook: false },
  { rule: "git push *", command: "export A=1 R=rm; $R a", hook: false },
  { rule: "git push *", command: "exec 3>&1; rm a", hook: false },
  { rule: "git push *", command: 'echo "$(date)"', hook: true },
  { rule: "git push *", command: "echo $((1+2))", hook: false },
  { rule: "git push *", command: 'echo "${HOME}"', hook: true },
  { rule: "git push *", command: "echo '${HOME}'", hook: false },
  { rule: "git push *", command: "echo '$(pwd)'", hook: false },
  { rule: "git push *", command: "diff <(ls) <(ls)", hook: true },
  { rule: "git push *", command: 'cat <<<"$(pwd)"', hook: true },
  { rule: "git push *", command: "echo $'a\\nb'", hook: true },
  { rule: "git push *", command: "for R in rm; do :; done; $R a", hook: true },
  { rule: "git push *", command: "f() { R=rm; }; f; $R a", hook: true },
  { rule: "git push *", command: "R=rm; $R a | cat", hook: false },
  { rule: "git push *", command: "R=rm & $R a", hook: true },
  { rule: "git push *", command: "echo a\\\\\nrm b", hook: false },
  { rule: "git push *", command: "[[ $x =~ ^(a|b)$ ]] && rm a", hook: true },
  { rule: "git push *", command: "(( 1 + 1 )) && rm a", hook: true },
  { rule: "git push *", command: "rm !(keep)", hook: true },
  { rule: "rm *", command: "echo $(cat <<'EOF'\nhello\nEOF\n)", hook: true },
  { rule: "rm *", command: "echo \"$(cat <<'EOF'\nrm a\nEOF\n)\"", hook: false },
  { rule: "rm *", command: "x=$(cat <<'EOF'\nhello\nEOF\n)", hook: false },
  { rule: "rm *", command: "cat <<<hello", hook: false },
  { rule: "rm *", command: "echo $'hi'", hook: true },
  { rule: "rm *", command: "ls !(keep)", hook: true },
  { rule: "rm *", command: "[[ -f a ]]", hook: false },
  { rule: "rm *", command: "(( 1 + 1 ))", hook: true },
  { rule: "rm *", command: "echo ${#x}", hook: true },
  { rule: "rm *", command: "cat <<'EOF'\nhello\nEOF", hook: false },
  { rule: "rm *", command: "echo $(( $(pwd | wc -c) ))", hook: true },
  { rule: "rm *", command: "echo $(echo hi)", hook: false },
  { rule: "rm *", command: "x=$(pwd)", hook: false },
  { rule: "rm *", command: 'echo $"hi"', hook: true },
  { rule: "rm *", command: "ls *.txt", hook: false },
  { rule: "rm *", command: "echo {a,b}", hook: true },
  { rule: "git push *", command: "[[ $x == a ]] && rm a", hook: true },
  { rule: "git push *", command: "[[ -f $x ]] && rm a", hook: true },
  { rule: "git push *", command: "[[ a =~ ^(a|b)$ ]] && rm a", hook: false },
  { rule: "git push *", command: "[[ a =~ b ]] && rm a", hook: false },
  { rule: "git push *", command: "[[ -f a ]] && rm a", hook: false },
  { rule: "git push *", command: "echo a \\\n b", hook: false },
  { rule: "git push *", command: 'for f in *.log; do rm "$f"; done', hook: true },
  { rule: "git push *", command: "case $x in a) rm b;; esac", hook: true },
  { rule: "git push *", command: 'while read -r l; do echo "$l"; done < f', hook: true },
  { rule: "git push *", command: 'cd "$TMPDIR" && ls', hook: true },
  { rule: "git push *", command: "S='rm a'; sh -c \"$S\"", hook: false },
  { rule: "git push *", command: "if [ -f a ]; then rm a; fi", hook: false },
  { rule: "git push *", command: "f() { rm a; }; f", hook: true },
  { rule: "git push *", command: "(cd src && ls)", hook: false },
  { rule: "git push *", command: "{ ls; }", hook: true },
  { rule: "git push *", command: 'echo "$HOME"', hook: false },
  { rule: "git push *", command: "ls > out.txt", hook: false },
  { rule: "git push *", command: "rm a 2>&1", hook: false },
  { rule: "git push *", command: "echo $1", hook: true },
  { rule: "git push *", command: "time ls", hook: false },
  { rule: "git push *", command: "! ls", hook: false },
  { rule: "git push *", command: "cat <<'EOF'\nx\nEOF\nls", hook: false },
  { rule: "git push *", command: "x=1; echo $x", hook: false },
  { rule: "git push *", command: 'ls | while read l; do echo "$l"; done', hook: true },
  { rule: "git push *", command: "echo {1..3}", hook: true },
  { rule: "git push *", command: "ls ~/x", hook: false },
  { rule: "git push *", command: 'echo "a\\\nb"', hook: true },
  { rule: "git push *", command: "function f { ls; }", hook: true },
  { rule: "git push *", command: "echo $(( x + 1 ))", hook: true },
  { rule: "rm *", command: "echo $x", hook: false },
  { rule: "rm *", command: 'echo "$x"', hook: true },
  { rule: "rm *", command: 'cd "$TMPDIR" && ls', hook: true },
  { rule: "rm *", command: "echo $1", hook: false },
  { rule: "rm *", command: "{ ls; }", hook: true },
  { rule: "rm *", command: "function f { ls; }", hook: true },
  { rule: "rm *", command: "f() { ls; }", hook: true },
  { rule: "rm *", command: 'for f in a; do echo "$f"; done', hook: true },
  { rule: "rm *", command: "case $x in a) ls;; esac", hook: true },
  { rule: "rm *", command: "echo $(( x + 1 ))", hook: true },
  { rule: "rm *", command: "x=1; echo $x", hook: false },
  { rule: "rm *", command: "[[ $x == a ]]", hook: true },
  { rule: "rm *", command: "$RMV a", limit: false, hook: true },
  { rule: "rm *", command: "echo $RMV", hook: false },
  { rule: "rm *", command: "echo a\\\nb", hook: true },
  { rule: "rm *", command: "ls;\\\nls", hook: true },
  { rule: "rm *", command: "ls; \\\nls", hook: false },
  { rule: "git push *", command: "echo $x", hook: true },
  { rule: "git push *", command: 'echo "$x"', hook: true },
  { rule: "git push *", command: "f() { ls; }", hook: true },
  { rule: "git push *", command: 'for f in a; do echo "$f"; done', hook: true },
  { rule: "git push *", command: "case $x in a) ls;; esac", hook: true },
  { rule: "git push *", command: "[[ $x == a ]]", hook: true },
  { rule: "git push *", command: "$RMV a", hook: true },
  { rule: "git push *", command: "echo $RMV", hook: true },
  { rule: "git push *", command: "echo a\\\nb", hook: true },
  { rule: "git push *", command: "ls;\\\nls", hook: true },
  { rule: "git push *", command: "ls; \\\nls", hook: false },
  { rule: "rm *", command: "case a in a) ls;; esac", hook: true },
  { rule: "rm *", command: 'case "$HOME" in a) ls;; esac', hook: true },
  { rule: "rm *", command: "for x in a; do ls; done", hook: false },
  { rule: "rm *", command: "(ls)", hook: false },
  { rule: "rm *", command: "if true; then ls; fi", hook: false },
  { rule: "rm *", command: "while false; do ls; done", hook: false },
  { rule: "rm *", command: "echo $PWD", hook: false },
  { rule: "rm *", command: "echo $NOPE_UNSET_VAR", hook: false },
  { rule: "rm *", command: "ls $x", hook: false },
  { rule: "rm *", command: 'echo "$PWD"', hook: true },
  { rule: "rm *", command: 'echo "$USER"', hook: true },
  { rule: "rm *", command: 'echo "$PATH"', hook: true },
  { rule: "rm *", command: 'echo "$SHELL"', hook: true },
  { rule: "rm *", command: 'echo "$TMPDIR"', hook: true },
  { rule: "rm *", command: 'echo "$LANG"', hook: true },
  { rule: "rm *", command: 'echo "$TERM"', hook: true },
  { rule: "rm *", command: 'echo "$OLDPWD"', hook: true },
  { rule: "rm *", command: 'echo "$EDITOR"', hook: true },
  { rule: "rm *", command: 'echo "$HOME/x"', hook: false },
  { rule: "rm *", command: 'echo "$1"', hook: true },
  { rule: "rm *", command: 'echo "$@"', hook: true },
  { rule: "rm *", command: 'echo "$?"', hook: true },
  { rule: "rm *", command: "echo $?", hook: false },
  { rule: "rm *", command: "echo $$", hook: false },
  { rule: "rm *", command: 'echo "$#"', hook: true },
  { rule: "rm *", command: 'x=1; echo "$x"', hook: false },
  { rule: "rm *", command: "[[ $HOME == a ]]", hook: false },
  { rule: "rm *", command: '[[ "$x" == a ]]', hook: true },
  { rule: "rm *", command: "echo $(( HOME + 1 ))", hook: true },
  { rule: "rm *", command: "echo $(( $x + 1 ))", hook: true },
  { rule: "rm *", command: "f() ( ls )", hook: true },
  { rule: "rm *", command: "{ ls; } > out", hook: true },
  { rule: "rm *", command: 'echo "a $x b"', hook: true },
  { rule: "rm *", command: 'test -n "$x"', hook: true },
  { rule: "rm *", command: '[ -n "$x" ]', hook: true },
  { rule: "rm *", command: "echo $x/y", hook: true },
  { rule: "rm *", command: "echo $USER", hook: false },
  { rule: "rm *", command: "echo $PATH", hook: false },
  { rule: "rm *", command: 'export x=1; echo "$x"', hook: false },
  { rule: "rm *", command: "for x in a b; do echo $x; done", hook: true },
  { rule: "git push *", command: "case a in a) ls;; esac", hook: true },
  { rule: "git push *", command: 'case "$HOME" in a) ls;; esac', hook: true },
  { rule: "git push *", command: "for x in a; do ls; done", hook: false },
  { rule: "git push *", command: "(ls)", hook: false },
  { rule: "git push *", command: "if true; then ls; fi", hook: false },
  { rule: "git push *", command: "while false; do ls; done", hook: false },
  { rule: "git push *", command: "echo $PWD", hook: true },
  { rule: "git push *", command: "echo $NOPE_UNSET_VAR", hook: true },
  { rule: "git push *", command: "ls $x", hook: true },
  { rule: "git push *", command: 'echo "$PWD"', hook: true },
  { rule: "git push *", command: 'echo "$USER"', hook: true },
  { rule: "git push *", command: 'echo "$PATH"', hook: true },
  { rule: "git push *", command: 'echo "$SHELL"', hook: true },
  { rule: "git push *", command: 'echo "$TMPDIR"', hook: true },
  { rule: "git push *", command: 'echo "$LANG"', hook: true },
  { rule: "git push *", command: 'echo "$TERM"', hook: true },
  { rule: "git push *", command: 'echo "$OLDPWD"', hook: true },
  { rule: "git push *", command: 'echo "$EDITOR"', hook: true },
  { rule: "git push *", command: 'echo "$HOME/x"', hook: false },
  { rule: "git push *", command: 'echo "$1"', hook: true },
  { rule: "git push *", command: 'echo "$@"', hook: true },
  { rule: "git push *", command: 'echo "$?"', hook: true },
  { rule: "git push *", command: "echo $?", hook: true },
  { rule: "git push *", command: "echo $$", hook: true },
  { rule: "git push *", command: 'echo "$#"', hook: true },
  { rule: "git push *", command: 'x=1; echo "$x"', hook: false },
  { rule: "git push *", command: "[[ $HOME == a ]]", hook: false },
  { rule: "git push *", command: '[[ "$x" == a ]]', hook: true },
  { rule: "git push *", command: "echo $(( HOME + 1 ))", hook: true },
  { rule: "git push *", command: "echo $(( $x + 1 ))", hook: true },
  { rule: "git push *", command: "f() ( ls )", hook: true },
  { rule: "git push *", command: "{ ls; } > out", hook: true },
  { rule: "git push *", command: 'echo "a $x b"', hook: true },
  { rule: "git push *", command: 'test -n "$x"', hook: true },
  { rule: "git push *", command: '[ -n "$x" ]', hook: true },
  { rule: "git push *", command: "echo $x/y", hook: true },
  { rule: "git push *", command: "echo $USER", hook: true },
  { rule: "git push *", command: "echo $PATH", hook: true },
  { rule: "git push *", command: 'export x=1; echo "$x"', hook: false },
  { rule: "git push *", command: "for x in a b; do echo $x; done", hook: true },
  { rule: "rm *", command: 'for f in a; do rm "$f"; done', limit: true },
  { rule: "rm *", command: "S='rm a'; sh -c \"$S\"", limit: true },
  { rule: "rm *", command: "R=rm; ${R} a", limit: false },
  { rule: "rm *", command: 'R=rm; "${R}" a', limit: false },
  { rule: "rm *", command: "x=$(echo rm); $x a", limit: false },
  { rule: "rm *", command: "R=rm; R+=x; $R a", limit: false },
  { rule: "rm *", command: "R=rm; unset R; $R a", limit: false },
  { rule: "rm *", command: "R=rm; read R; $R a", limit: false },
  { rule: "rm *", command: "exec rm a", limit: true },
  { rule: "rm *", command: "rm a #'", limit: true },
  { rule: "rm *", command: "echo \"it's\" # don't\nrm a", limit: true },
  { rule: "rm *", command: "echo a \\\n; rm b", limit: true },
  { rule: "rm *", command: "R=rm; $R a", limit: true },
  { rule: "rm *", command: "R=ls; $R a", limit: false },
  { rule: "rm *", command: "echo $(rm a)", limit: true },
  { rule: "rm *", command: 'echo "$(rm a)"', limit: true },
  { rule: "rm *", command: "x=$(rm a)", limit: true },
  { rule: "rm *", command: "cat <<EOF\n`rm a`\nEOF", limit: false },
  { rule: "rm *", command: "cat <<'EOF'\n`rm a`\nEOF", limit: false },
  { rule: "rm *", command: '"$RMV" a', limit: false },
  { rule: "rm *", command: "R=$RMV; $R a", limit: false },
  { rule: "rm *", command: "{ rm a; }", limit: true },
  { rule: "rm *", command: "cat <<EOF\n${x:-$(rm a)}\nEOF", limit: true },
  { rule: "rm *", command: 'echo "`rm a`"', limit: true },
  { rule: "rm *", command: "echo `rm a`", limit: true },
  { rule: "rm *", command: "$NOPE_UNSET_VAR a", limit: false },
  { rule: "rm *", command: "bash -eo pipefail -c 'rm a'", limit: true },
  { rule: "rm *", command: "bash -euo pipefail -c 'rm b'", limit: true },
  { rule: "rm *", command: "bash -O extglob -c 'rm x.txt'", limit: true },
  { rule: "rm *", command: "bash -c -- 'rm y.txt'", limit: true },
  { rule: "rm *", command: "bash -e -o pipefail -c 'rm nofile1'", limit: true },
  { rule: "rm *", command: "sh -ec 'rm nofile2'", limit: true },
  { rule: "rm *", command: 'echo a > "$LOG"', hook: true },
  { rule: "rm *", command: "echo a >> $LOG", hook: true },
  { rule: "rm *", command: 'grep -q x <<< "$out"', hook: true },
  { rule: "rm *", command: "NODE_ENV=$ENV echo a", hook: true },
  { rule: "rm *", command: "OUT=$x; ls", hook: true },
  { rule: "rm *", command: 'echo a > "$HOME/x.log"', hook: false },
  { rule: "rm *", command: "OUT=$HOME; ls", hook: false },
  { rule: "rm *", command: "echo a 2> $LOG", hook: true },
  { rule: "rm *", command: 'cat < "$f"', hook: true },
  { rule: "rm *", command: 'echo "$LOG"', hook: true },
  { rule: "git push *", command: 'echo a > "$LOG"', hook: true },
  { rule: "git push *", command: "echo a >> $LOG", hook: true },
  { rule: "git push *", command: 'grep -q x <<< "$out"', hook: true },
  { rule: "git push *", command: "NODE_ENV=$ENV echo a", hook: true },
  { rule: "git push *", command: "OUT=$x; ls", hook: true },
  { rule: "git push *", command: 'echo a > "$HOME/x.log"', hook: false },
  { rule: "git push *", command: "OUT=$HOME; ls", hook: false },
  { rule: "git push *", command: "echo a 2> $LOG", hook: true },
  { rule: "git push *", command: 'cat < "$f"', hook: true },
  { rule: "git push *", command: 'echo "$LOG"', hook: true },
  { rule: "rm *", command: 'OUT="$x"; ls', hook: true },
  { rule: "rm *", command: "OUT=$x/a; ls", hook: true },
  { rule: "rm *", command: 'OUT="a$x"; ls', hook: true },
  { rule: "rm *", command: 'OUT="$x/a"; ls', hook: true },
  { rule: "rm *", command: 'OUT="$TMPDIR"; ls', hook: true },
  { rule: "rm *", command: 'NODE_ENV="$ENV" echo a', hook: true },
  { rule: "rm *", command: 'NODE_ENV="$ENV/a" echo a', hook: true },
  { rule: "rm *", command: "export OUT=$x; ls", hook: true },
  { rule: "rm *", command: 'export OUT="$x"; ls', hook: true },
  { rule: "rm *", command: 'echo a > "$x/y"', hook: true },
  { rule: "rm *", command: "echo a > $x.log", hook: true },
  { rule: "rm *", command: 'echo a > "$TMPDIR/x"', hook: true },
  { rule: "rm *", command: "cat <<< $out", hook: true },
  { rule: "rm *", command: 'cat <<< "a $out"', hook: true },
  { rule: "rm *", command: 'cat <<< "$HOME"', hook: false },
  { rule: "rm *", command: "OUT=$(pwd); ls", hook: false },
  { rule: "rm *", command: 'OUT="$(pwd)/a"; ls', hook: false },
  { rule: "rm *", command: 'echo a > "$(pwd)/z.log"', hook: true },
  { rule: "rm *", command: 'while read l; do echo ok; done < "$f"', hook: true },
  { rule: "git push *", command: 'OUT="$x"; ls', hook: true },
  { rule: "git push *", command: "OUT=$x/a; ls", hook: true },
  { rule: "git push *", command: 'OUT="a$x"; ls', hook: true },
  { rule: "git push *", command: 'OUT="$x/a"; ls', hook: true },
  { rule: "git push *", command: 'OUT="$TMPDIR"; ls', hook: true },
  { rule: "git push *", command: 'NODE_ENV="$ENV" echo a', hook: true },
  { rule: "git push *", command: 'NODE_ENV="$ENV/a" echo a', hook: true },
  { rule: "git push *", command: "export OUT=$x; ls", hook: true },
  { rule: "git push *", command: 'export OUT="$x"; ls', hook: true },
  { rule: "git push *", command: 'echo a > "$x/y"', hook: true },
  { rule: "git push *", command: "echo a > $x.log", hook: true },
  { rule: "git push *", command: 'echo a > "$TMPDIR/x"', hook: true },
  { rule: "git push *", command: "cat <<< $out", hook: true },
  { rule: "git push *", command: 'cat <<< "a $out"', hook: true },
  { rule: "git push *", command: 'cat <<< "$HOME"', hook: false },
  { rule: "git push *", command: "OUT=$(pwd); ls", hook: false },
  { rule: "git push *", command: 'OUT="$(pwd)/a"; ls', hook: false },
  { rule: "git push *", command: 'echo a > "$(pwd)/z.log"', hook: true },
  { rule: "git push *", command: 'while read l; do echo ok; done < "$f"', hook: true },
  {
    rule: "rm *",
    command: "git commit -m \"$(cat <<'EOF'\nfix: rename the helper\nEOF)\"",
    limit: false,
    hook: true,
  },
  {
    rule: "rm *",
    command: "git commit -m \"$(cat <<'EOF'\nfix: rename the helper\nEOF\n)\"",
    limit: false,
    hook: false,
  },
  {
    rule: "git push *",
    command: "git commit -m \"$(cat <<'EOF'\nfix: rename the helper\nEOF)\"",
    hook: true,
  },
  {
    rule: "git push *",
    command: "git commit -m \"$(cat <<'EOF'\nfix: rename the helper\nEOF\n)\"",
    hook: false,
  },
  { rule: "rm *", command: "echo \"$(cat <<'EOF'\nx\nEOF)\"; ls", hook: true },
  { rule: "rm *", command: 'git commit -m "$(cat <<EOF\nrm a\nEOF)"', limit: false, hook: true },
  { rule: "git push *", command: "echo \"$(cat <<'EOF'\nx\nEOF)\"; ls", hook: true },
  { rule: "git push *", command: 'git commit -m "$(cat <<EOF\nrm a\nEOF)"', hook: true },
  { rule: "git push *", command: "git commit -m \"$(cat <<'EOF'\nx\nEOF\n)\"", hook: false },
  { rule: "git push *", command: 'git commit -m "$(cat <<EOF\nx\nEOF\n)"', hook: true },
  { rule: "git push *", command: "echo \"$(cat <<'EOF'\nx\nEOF\n)\"", hook: false },
  { rule: "git push *", command: "echo $(cat <<'EOF'\nx\nEOF\n)", hook: true },
  { rule: "git push *", command: "echo \"$(cat <<'EOF'\nx\nEOF\n)\" && echo $(date)", hook: true },
  {
    rule: "git push *",
    command: "git commit -m \"$(cat <<'EOF'\nx $HOME y\nEOF\n)\"",
    hook: false,
  },
  { rule: "git push *", command: 'echo "$(cat <<"EOF"\nx\nEOF\n)"', hook: false },
  { rule: "git push *", command: 'echo "$(cat <<\\EOF\nx\nEOF\n)"', hook: false },
  { rule: "git push *", command: "echo \"$(cat <<-'EOF'\n\tx\n\tEOF\n)\"", hook: true },
  { rule: "git push *", command: "echo \"$(cat <<'EOF' | tr a b\nx\nEOF\n)\"", hook: true },
  {
    rule: "git push *",
    command: "echo \"$(cat <<'EOF'\nx\nEOF\n)$(cat <<'EOF'\ny\nEOF\n)\"",
    hook: false,
  },
  { rule: "git push *", command: 'echo "$(cat <<\'EOF\'\nx\nEOF\n)" "$x"', hook: true },
  { rule: "git push *", command: "x=\"$(cat <<'EOF'\nx\nEOF\n)\"; echo ok", hook: false },
  { rule: "git push *", command: "echo \"$(cat<<'EOF'\nx\nEOF\n)\"", hook: false },
  { rule: "git push *", command: 'echo "$(printf x)"', hook: true },
  { rule: "git push *", command: 'echo "$(cat a)"', hook: true },
  { rule: "rm *", command: "git commit -m \"$(cat <<'EOF'\nx\nEOF\n)\"", hook: false },
  { rule: "rm *", command: 'git commit -m "$(cat <<EOF\nx\nEOF\n)"', hook: true },
  { rule: "rm *", command: "echo \"$(cat <<'EOF'\nx\nEOF\n)\"", hook: false },
  { rule: "rm *", command: "echo $(cat <<'EOF'\nx\nEOF\n)", hook: true },
  { rule: "rm *", command: "echo \"$(cat <<'EOF'\nx\nEOF\n)\" && echo $(date)", hook: true },
  { rule: "rm *", command: "git commit -m \"$(cat <<'EOF'\nx $HOME y\nEOF\n)\"", hook: false },
  { rule: "rm *", command: 'echo "$(cat <<"EOF"\nx\nEOF\n)"', hook: false },
  { rule: "rm *", command: 'echo "$(cat <<\\EOF\nx\nEOF\n)"', hook: false },
  { rule: "rm *", command: "echo \"$(cat <<-'EOF'\n\tx\n\tEOF\n)\"", hook: true },
  { rule: "rm *", command: "echo \"$(cat <<'EOF' | tr a b\nx\nEOF\n)\"", hook: true },
  {
    rule: "rm *",
    command: "echo \"$(cat <<'EOF'\nx\nEOF\n)$(cat <<'EOF'\ny\nEOF\n)\"",
    hook: false,
  },
  { rule: "rm *", command: 'echo "$(cat <<\'EOF\'\nx\nEOF\n)" "$x"', hook: true },
  { rule: "rm *", command: "x=\"$(cat <<'EOF'\nx\nEOF\n)\"; echo ok", hook: false },
  { rule: "rm *", command: "echo \"$(cat<<'EOF'\nx\nEOF\n)\"", hook: false },
  { rule: "rm *", command: 'echo "$(cat a)"', hook: false },
  { rule: "rm *", command: "rm b \"$(cat <<'EOF'\nx\nEOF)\"", limit: true },
  { rule: "rm *", command: 'rm nofile4 "', limit: true },
  { rule: "rm *", command: "ls $((", limit: true },
  { rule: "git push *", command: "echo \"$(cat <<'EOF'\nx\nEOF\n) $(date)\"", hook: false },
  { rule: "rm *", command: "echo \"$(cat <<'EOF'\nx\nEOF\n) $(date)\"", hook: false },
];

for (const { rule, command, limit, hook } of CLAUDE_CODE_VERDICTS) {
  test(`D-RG5-04: Bash(${rule}) judges ${JSON.stringify(command)} as Claude Code does, as a limit and as an if condition`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
    const predicate = compileIfPredicate(`Bash(${rule})`, "PreToolUse", compileContext);
    const event = { toolName: "bash", input: { command } };
    const expected = { limit, hook };

    // act
    const judged = {
      limit:
        limit === undefined
          ? undefined
          : commandLimitFires(predicate, event, extensionContext) ||
            scriptLimitFires(predicate, event),
      hook:
        hook === undefined ? undefined : ifFires(predicate, event, extensionContext, "PreToolUse"),
    };

    // assert
    assert.deepStrictEqual(judged, expected);
  });
}

test("D-RG5-04: a PowerShell limit is judged as its if condition is", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const predicate = compileIfPredicate("PowerShell(Remove-Item *)", "PreToolUse", compileContext);
  const events = [
    { toolName: "powershell", input: { command: "Remove-Item a" } },
    { toolName: "powershell", input: { command: "Get-Item a" } },
  ];

  // act
  const judged = events.map((event) => commandLimitFires(predicate, event, extensionContext));

  // assert
  assert.deepStrictEqual(judged, [true, false]);
});

test("keeps command-bearing rules on their own shell tool", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const powerShellPredicate = compileIfPredicate(
    "PowerShell(Get-ChildItem *)",
    "PreToolUse",
    compileContext,
  );
  const bashPredicate = compileIfPredicate("Bash(git *)", "PreToolUse", compileContext);
  const rows = [
    {
      name: "PowerShell rule on a matching powershell command",
      predicate: powerShellPredicate,
      event: { toolName: "powershell", input: { command: "Get-ChildItem -Path ." } },
    },
    {
      name: "PowerShell rule on a different powershell command",
      predicate: powerShellPredicate,
      event: { toolName: "powershell", input: { command: "Remove-Item x" } },
    },
    {
      name: "PowerShell rule on a bash event",
      predicate: powerShellPredicate,
      event: { toolName: "bash", input: { command: "Get-ChildItem -Path ." } },
    },
    {
      name: "Bash rule on a powershell event",
      predicate: bashPredicate,
      event: { toolName: "powershell", input: { command: "git status" } },
    },
    {
      name: "Bash rule on a bash event",
      predicate: bashPredicate,
      event: { toolName: "bash", input: { command: "git status" } },
    },
  ] as const;
  const expected = [
    { name: "PowerShell rule on a matching powershell command", fires: true },
    { name: "PowerShell rule on a different powershell command", fires: false },
    { name: "PowerShell rule on a bash event", fires: false },
    { name: "Bash rule on a powershell event", fires: false },
    { name: "Bash rule on a bash event", fires: true },
  ];

  // act
  const decisions = rows.map(({ name, predicate, event }) => ({
    name,
    fires: ifFires(predicate, event, extensionContext, "PreToolUse"),
  }));

  // assert
  assert.deepStrictEqual(decisions, expected);
});

test("fails open when Bash command parsing exceeds the recursion limit", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const predicate = compileIfPredicate("Bash(git push *)", "PostToolUse", compileContext);
  let nestedCommand = "echo";
  for (let depth = 0; depth < 16; depth++) {
    nestedCommand = `$(${nestedCommand})`;
  }

  const event = { toolName: "bash", input: { command: nestedCommand } };

  // act
  const fires = ifFires(predicate, event, extensionContext, "PostToolUse");

  // assert
  assert.equal(fires, true);
});

test("evaluates PowerShell matches, misses, and missing commands independently", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const predicate = compileIfPredicate("PowerShell(Get-ChildItem *)", "PreToolUse", compileContext);
  const rows = [
    {
      name: "known command",
      event: { toolName: "powershell", input: { command: "Get-ChildItem -Path ." } },
    },
    {
      name: "alias command",
      event: { toolName: "powershell", input: { command: "gci -Path ." } },
    },
    {
      name: "non-matching command",
      event: { toolName: "powershell", input: { command: "Remove-Item x" } },
    },
    { name: "empty command", event: { toolName: "powershell", input: { command: "" } } },
    { name: "missing command", event: { toolName: "powershell", input: {} } },
    { name: "non-string command", event: { toolName: "powershell", input: { command: 42 } } },
  ] as const;
  const expected = [
    { name: "known command", fires: true },
    { name: "alias command", fires: true },
    { name: "non-matching command", fires: false },
    { name: "empty command", fires: false },
    { name: "missing command", fires: false },
    { name: "non-string command", fires: false },
  ];

  // act
  const decisions = rows.map(({ name, event }) => ({
    name,
    fires: ifFires(predicate, event, extensionContext, "PreToolUse"),
  }));

  // assert
  assert.deepStrictEqual(decisions, expected);
});

test("fails open when PowerShell command parsing exceeds the recursion limit", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const predicate = compileIfPredicate(
    "PowerShell(Get-ChildItem *)",
    "PostToolUse",
    compileContext,
  );
  let nestedCommand = "Get-Location";
  for (let depth = 0; depth < 16; depth++) {
    nestedCommand = `$(${nestedCommand})`;
  }

  const event = { toolName: "powershell", input: { command: nestedCommand } };

  // act
  const fires = ifFires(predicate, event, extensionContext, "PostToolUse");

  // assert
  assert.equal(fires, true);
});

test("evaluates path membership, non-membership, absolute paths, and cwd fallback", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const sourcePredicate = compileIfPredicate("Read(src/**)", "PreToolUse", compileContext);
  const cwdPredicate = compileIfPredicate("Read(./**)", "PreToolUse", compileContext, {
    mode: "deny",
  });
  const rows = [
    {
      name: "relative member",
      predicate: sourcePredicate,
      event: { toolName: "read", input: { path: "src/runtime.ts" } },
    },
    {
      name: "absolute member",
      predicate: sourcePredicate,
      event: { toolName: "read", input: { path: "/workspace/plugin/src/runtime.ts" } },
    },
    {
      name: "path non-member",
      predicate: sourcePredicate,
      event: { toolName: "read", input: { path: "docs/runtime.md" } },
    },
    {
      name: "unknown tool",
      predicate: sourcePredicate,
      event: { toolName: "bash", input: { path: "src/runtime.ts" } },
    },
    {
      name: "missing tool",
      predicate: sourcePredicate,
      event: { input: { path: "src/runtime.ts" } },
    },
    {
      name: "non-string tool",
      predicate: sourcePredicate,
      event: { toolName: 42, input: { path: "src/runtime.ts" } },
    },
    {
      name: "missing path at cwd",
      predicate: cwdPredicate,
      event: { toolName: "ls", input: {} },
    },
    {
      name: "non-string path at cwd",
      predicate: cwdPredicate,
      event: { toolName: "ls", input: { path: 42 } },
    },
    {
      name: "missing path outside source pattern",
      predicate: sourcePredicate,
      event: { toolName: "read", input: {} },
    },
  ] as const;
  const expected = [
    { name: "relative member", fires: true },
    { name: "absolute member", fires: true },
    { name: "path non-member", fires: false },
    { name: "unknown tool", fires: false },
    { name: "missing tool", fires: false },
    { name: "non-string tool", fires: false },
    { name: "missing path at cwd", fires: true },
    { name: "non-string path at cwd", fires: true },
    { name: "missing path outside source pattern", fires: false },
  ];

  // act
  const outcomes = rows.map(({ name, predicate, event }) => ({
    name,
    fires: ifFires(predicate, event, extensionContext, "PreToolUse"),
  }));

  // assert
  assert.deepStrictEqual(outcomes, expected);
});

test("evaluates a path in each spelling that Pi's tools open", () => {
  // arrange
  const compileContext = {
    homedir: homedir(),
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const homePredicate = compileIfPredicate("Read(~/keys/**)", "PreToolUse", compileContext);
  const sourcePredicate = compileIfPredicate("Read(./my notes/**)", "PreToolUse", compileContext);
  const rows = [
    { name: "home tilde", predicate: homePredicate, path: "~/keys/a" },
    { name: "at sign before the home tilde", predicate: homePredicate, path: "@~/keys/a" },
    { name: "file URL", predicate: sourcePredicate, path: "file:///workspace/plugin/my%20notes/a" },
    { name: "Unicode space", predicate: sourcePredicate, path: "my\u2007notes/a" },
    {
      name: "file URL that does not convert",
      predicate: sourcePredicate,
      path: "file://host/my notes/a",
    },
    { name: "tilde of another user", predicate: homePredicate, path: "~other/keys/a" },
  ];
  const expected = [
    { name: "home tilde", fires: true },
    { name: "at sign before the home tilde", fires: false },
    { name: "file URL", fires: true },
    { name: "Unicode space", fires: true },
    { name: "file URL that does not convert", fires: false },
    { name: "tilde of another user", fires: false },
  ];

  // act
  const outcomes = rows.map(({ name, predicate, path }) => ({
    name,
    fires: ifFires(
      predicate,
      { toolName: "read", input: { path } },
      extensionContext,
      "PreToolUse",
    ),
  }));

  // assert
  assert.deepStrictEqual(outcomes, expected);
});

test("evaluates MCP literal equality, server membership, and wrong servers", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const literalPredicate = compileIfPredicate("mcp__files__read", "PreToolUse", compileContext);
  const prefixPredicate = compileIfPredicate("mcp__files__*", "PreToolUse", compileContext);
  const rows = [
    { name: "literal equality", predicate: literalPredicate, toolName: "mcp__files__read" },
    { name: "literal mismatch", predicate: literalPredicate, toolName: "mcp__files__write" },
    { name: "server member", predicate: prefixPredicate, toolName: "mcp__files__write" },
    { name: "wrong server", predicate: prefixPredicate, toolName: "mcp__search__read" },
  ] as const;
  const expected = [
    { name: "literal equality", fires: true },
    { name: "literal mismatch", fires: false },
    { name: "server member", fires: true },
    { name: "wrong server", fires: false },
  ];

  // act
  const outcomes = rows.map(({ name, predicate, toolName }) => ({
    name,
    fires: ifFires(predicate, { toolName, input: {} }, extensionContext, "PreToolUse"),
  }));

  // assert
  assert.deepStrictEqual(outcomes, expected);
});

test("ANAME-02: compiles the delivered plugin tool name as an MCP literal that fires on it", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd } as ExtensionContext;
  const expectedOutcome = {
    predicate: { kind: "mcp-literal", toolName: "mcp__plugin_acme_db__query" },
    fires: true,
  };

  // act
  const predicate = compileIfPredicate("mcp__plugin_acme_db__query", "PreToolUse", compileContext);
  const fires = ifFires(
    predicate,
    { toolName: "mcp__plugin_acme_db__query", input: {} },
    extensionContext,
    "PreToolUse",
  );

  // assert
  assert.deepStrictEqual({ predicate, fires }, expectedOutcome);
});

for (const declaration of ["mcp__plugin_acme_db", "mcp__plugin_acme_db__*"]) {
  test(`ANAME-02: compiles ${declaration} to the delivered server prefix and fires only on its tools`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = { cwd: compileContext.cwd } as ExtensionContext;
    const toolNames = ["mcp__plugin_acme_db__query", "mcp__plugin_acme_db2__query", "mcp"];
    const expectedOutcome = {
      predicate: { kind: "mcp-server-prefix", serverPrefix: "mcp__plugin_acme_db__" },
      outcomes: [
        { toolName: "mcp__plugin_acme_db__query", fires: true },
        { toolName: "mcp__plugin_acme_db2__query", fires: false },
        { toolName: "mcp", fires: false },
      ],
    };

    // act
    const predicate = compileIfPredicate(declaration, "PreToolUse", compileContext);
    const outcomes = toolNames.map((toolName) => ({
      toolName,
      fires: ifFires(predicate, { toolName, input: {} }, extensionContext, "PreToolUse"),
    }));

    // assert
    assert.deepStrictEqual({ predicate, outcomes }, expectedOutcome);
  });
}

for (const { declaration, piName, server, fires } of [
  {
    declaration: "mcp__plugin_hook-demo_stub-server__echo",
    piName: "mcp__plugin_hook_demo_stub_server__echo",
    server: "plugin_hook-demo_stub-server",
    fires: true,
  },
  {
    declaration: "mcp__plugin_hook_demo_stub_server__echo",
    piName: "mcp__plugin_hook_demo_stub_server__echo",
    server: "plugin_hook-demo_stub-server",
    fires: false,
  },
  {
    declaration: "mcp__echo-server__echo-text",
    piName: "mcp__echo_server__echo_text",
    server: "echo-server",
    fires: true,
  },
  {
    declaration: "mcp__echo-server__echo_text",
    piName: "mcp__echo_server__echo_text",
    server: "echo-server",
    fires: true,
  },
  {
    declaration: "mcp__plugin_hook-demo_stub-server",
    piName: "mcp__plugin_hook_demo_stub_server__echo",
    server: "plugin_hook-demo_stub-server",
    fires: true,
  },
  {
    declaration: "mcp__plugin_hook-demo_stub-server__*",
    piName: "mcp__plugin_hook_demo_stub_server__echo",
    server: "plugin_hook-demo_stub-server",
    fires: true,
  },
  {
    declaration: "mcp__plugin_hook_demo_stub_server",
    piName: "mcp__plugin_hook_demo_stub_server__echo",
    server: "plugin_hook-demo_stub-server",
    fires: false,
  },
  {
    declaration: "mcp__plugin_hook_demo_stub_server__*",
    piName: "mcp__plugin_hook_demo_stub_server__echo",
    server: "plugin_hook-demo_stub-server",
    fires: false,
  },
]) {
  test(`D-P5-04: ${declaration} fires on the built-in tool ${piName} of ${server}: ${fires}`, () => {
    // arrange
    const compileContext = {
      homedir: "/home/plugin-user",
      cwd: "/workspace/plugin",
      projectRoot: "/workspace/plugin",
    } satisfies CompileIfPredicateContext;
    const extensionContext = { cwd: compileContext.cwd } as ExtensionContext;
    const predicate = compileIfPredicate(declaration, "PreToolUse", compileContext);

    // act
    const fired = ifFires(
      predicate,
      { toolName: piName, input: {} },
      extensionContext,
      "PreToolUse",
      { piName, builtinServer: server },
    );

    // assert
    assert.strictEqual(fired, fires);
  });
}

test("matches no MCP arm on an event with no tool name when no tool is given", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd } as ExtensionContext;
  const predicates = [
    compileIfPredicate("mcp__files__read", "PreToolUse", compileContext),
    compileIfPredicate("mcp__files__*", "PreToolUse", compileContext),
  ];

  // act
  const fired = predicates.map((predicate) =>
    ifFires(predicate, { input: {} }, extensionContext, "PreToolUse"),
  );

  // assert
  assert.deepStrictEqual(fired, [false, false]);
});

test("dispatches all nine predicate arms in stable row order", () => {
  // arrange
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } satisfies CompileIfPredicateContext;
  const extensionContext = { cwd: compileContext.cwd, mode: "print" } as ExtensionContext;
  const rows = [
    {
      name: "match-all",
      predicate: MATCH_ALL_IF,
      event: { reason: "startup" },
      eventName: "SessionStart",
    },
    {
      name: "tool-less-event",
      predicate: compileIfPredicate("Bash(git *)", "SessionStart", compileContext),
      event: { reason: "startup" },
      eventName: "SessionStart",
    },
    {
      name: "bash",
      predicate: compileIfPredicate("Bash(git *)", "PreToolUse", compileContext),
      event: { toolName: "bash", input: { command: "git status" } },
      eventName: "PreToolUse",
    },
    {
      name: "powershell",
      predicate: compileIfPredicate("PowerShell(Get-ChildItem *)", "PreToolUse", compileContext),
      event: { toolName: "powershell", input: { command: "Get-ChildItem -Path ." } },
      eventName: "PreToolUse",
    },
    {
      name: "path-tool",
      predicate: compileIfPredicate("Read(src/**)", "PreToolUse", compileContext),
      event: { toolName: "read", input: { path: "src/runtime.ts" } },
      eventName: "PreToolUse",
    },
    {
      name: "mcp-literal",
      predicate: compileIfPredicate("mcp__files__read", "PreToolUse", compileContext),
      event: { toolName: "mcp__files__read", input: {} },
      eventName: "PreToolUse",
    },
    {
      name: "mcp-server-prefix",
      predicate: compileIfPredicate("mcp__files__*", "PreToolUse", compileContext),
      event: { toolName: "mcp__files__write", input: {} },
      eventName: "PreToolUse",
    },
    {
      name: "agent-call",
      predicate: compileIfPredicate("Agent(*)", "PreToolUse", compileContext),
      event: { toolName: "Agent", input: {} },
      eventName: "PreToolUse",
      tool: AGENT_CALL_TOOL,
    },
    {
      name: "no-call",
      predicate: compileIfPredicate("Agent(demo:reviewer)", "PreToolUse", compileContext),
      event: { toolName: "Agent", input: {} },
      eventName: "PreToolUse",
      tool: AGENT_CALL_TOOL,
    },
  ] as const satisfies ReadonlyArray<{
    readonly name: IfPredicate["kind"];
    readonly predicate: IfPredicate;
    readonly event: unknown;
    readonly eventName: BucketAEvent;
    readonly tool?: McpToolIdentity;
  }>;
  const expected = [
    { name: "match-all", predicateKind: "match-all", fires: true },
    { name: "tool-less-event", predicateKind: "tool-less-event", fires: false },
    { name: "bash", predicateKind: "bash", fires: true },
    { name: "powershell", predicateKind: "powershell", fires: true },
    { name: "path-tool", predicateKind: "path-tool", fires: true },
    { name: "mcp-literal", predicateKind: "mcp-literal", fires: true },
    { name: "mcp-server-prefix", predicateKind: "mcp-server-prefix", fires: true },
    { name: "agent-call", predicateKind: "agent-call", fires: true },
    { name: "no-call", predicateKind: "no-call", fires: false },
  ];

  // act
  const outcomes = rows.map((row) => ({
    name: row.name,
    predicateKind: row.predicate.kind,
    fires: ifFires(
      row.predicate,
      row.event,
      extensionContext,
      row.eventName,
      "tool" in row ? row.tool : undefined,
    ),
  }));

  // assert
  assert.deepStrictEqual(outcomes, expected);
});

const AGENT_COMPILE_CONTEXT = {
  homedir: "/home/plugin-user",
  cwd: "/workspace/plugin",
  projectRoot: "/workspace/plugin",
} satisfies CompileIfPredicateContext;

for (const declaration of ["Agent", "Task", "Agent(*)", "Task(*)", "  Agent  "]) {
  test(`D-RG4-01: compiles the if condition ${JSON.stringify(declaration)} to the agent-call predicate`, () => {
    // arrange

    // act
    const predicate = compileIfPredicate(declaration, "PreToolUse", AGENT_COMPILE_CONTEXT);

    // assert
    assert.deepStrictEqual(predicate, { kind: "agent-call" });
  });
}

for (const declaration of [
  "Agent(reviewer)",
  "Agent(demo:reviewer)",
  "Agent(other)",
  "Agent()",
  "Task(x)",
  "Task(reviewer)",
]) {
  test(`D-RG4-01: compiles the if condition ${declaration} to the no-call predicate`, () => {
    // arrange

    // act
    const predicate = compileIfPredicate(declaration, "PreToolUse", AGENT_COMPILE_CONTEXT);

    // assert
    assert.deepStrictEqual(predicate, { kind: "no-call" });
  });
}

test("D-RG4-01: compiles an if condition of Agent on a session event to the tool-less-event predicate", () => {
  // arrange

  // act
  const predicate = compileIfPredicate("Agent", "SessionStart", AGENT_COMPILE_CONTEXT);

  // assert
  assert.deepStrictEqual(predicate, { kind: "tool-less-event" });
});

test("D-RG4-01: the agent-call predicate fires for an Agent call", () => {
  // arrange
  const extensionContext = { cwd: "/workspace/plugin", mode: "print" } as ExtensionContext;
  const event = { toolName: "Agent", input: {} };

  // act
  const fired = ifFires(
    { kind: "agent-call" },
    event,
    extensionContext,
    "PreToolUse",
    AGENT_CALL_TOOL,
  );

  // assert
  assert.strictEqual(fired, true);
});

for (const { label, event, tool } of [
  {
    label: "a foreign subagent tool",
    event: { toolName: "subagent", input: {} },
    tool: FOREIGN_SUBAGENT_TOOL,
  },
  { label: "a Bash call", event: { toolName: "bash", input: {} }, tool: BASH_TOOL },
  {
    label: "an event whose tool is not given",
    event: { toolName: "Agent", input: {} },
    tool: undefined,
  },
]) {
  test(`D-RG4-01: the agent-call predicate fires for no call of ${label}`, () => {
    // arrange
    const extensionContext = { cwd: "/workspace/plugin", mode: "print" } as ExtensionContext;

    // act
    const fired = ifFires({ kind: "agent-call" }, event, extensionContext, "PreToolUse", tool);

    // assert
    assert.strictEqual(fired, false);
  });
}

for (const tool of [AGENT_CALL_TOOL, FOREIGN_SUBAGENT_TOOL, BASH_TOOL]) {
  test(`D-RG4-01: the no-call predicate fires for no call of ${JSON.stringify(tool)}`, () => {
    // arrange
    const extensionContext = { cwd: "/workspace/plugin", mode: "print" } as ExtensionContext;
    const event = { toolName: tool.piName, input: {} };

    // act
    const fired = ifFires({ kind: "no-call" }, event, extensionContext, "PreToolUse", tool);

    // assert
    assert.strictEqual(fired, false);
  });
}

test("D-RG4-01: an if of Agent selects no Bash call", () => {
  // arrange
  const extensionContext = { cwd: "/workspace/plugin", mode: "print" } as ExtensionContext;
  const predicate = compileIfPredicate("Agent", "PreToolUse", AGENT_COMPILE_CONTEXT);

  // act
  const fired = ifFires(
    predicate,
    { toolName: "bash", input: { command: "git status" } },
    extensionContext,
    "PreToolUse",
    BASH_TOOL,
  );

  // assert
  assert.strictEqual(fired, false);
});
