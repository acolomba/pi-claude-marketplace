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
      piEvents: ["read", "grep", "find", "ls"],
      pathGlob: {
        raw: "src/**",
        anchor: { kind: "cwd" },
        absoluteBase: "/workspace/plugin",
        tokens: [{ kind: "literal", text: "src" }, { kind: "slash" }, { kind: "globstar" }],
      },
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
      },
      fires,
    },
    expectedOutcome,
  );
});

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
      piEvents: ["read", "grep", "find", "ls"],
      raw: "src/**",
      trailingWordBoundary: undefined,
      isCommandNameOnly: undefined,
    },
    {
      declaration: "Edit(src/**)",
      kind: "path-tool",
      piEvents: ["edit", "write"],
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
    compileIfPredicate(" ", "PreToolUse", compileContext, log),
    compileIfPredicate("Bash(x)", "SessionStart", compileContext, log),
    compileIfPredicate("Bash(git push", "PreToolUse", compileContext, log),
    compileIfPredicate("Read(src/**)", "PreToolUse", compileContext, log),
    compileIfPredicate("Grep(TODO)", "PreToolUse", compileContext, log),
  ];

  // assert
  assert.strictEqual(predicates.filter((predicate) => predicate === MATCH_ALL_IF).length, 4);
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
  const cwdPredicate = compileIfPredicate("Read(./**)", "PreToolUse", compileContext);
  const rows = [
    {
      name: "relative member",
      predicate: sourcePredicate,
      event: { toolName: "read", input: { path: "src/runtime.ts" } },
    },
    {
      name: "absolute member",
      predicate: sourcePredicate,
      event: { toolName: "grep", input: { path: "/workspace/plugin/src/runtime.ts" } },
    },
    {
      name: "path non-member",
      predicate: sourcePredicate,
      event: { toolName: "find", input: { path: "docs/runtime.md" } },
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
      event: { toolName: "grep", input: {} },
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
    { name: "at sign and home tilde", predicate: homePredicate, path: "@~/keys/a" },
    { name: "at sign", predicate: sourcePredicate, path: "@my notes/a" },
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
    { name: "at sign and home tilde", fires: true },
    { name: "at sign", fires: true },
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
