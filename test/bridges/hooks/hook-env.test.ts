import assert from "node:assert/strict";
import { mkdir, readdir, symlink } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  hookPathVars,
  prepareHookEnv,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  PathContainmentError,
  SymlinkRefusedError,
} from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { HookDispatchContext } from "../../../extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { TestContext } from "node:test";

test("applies every SessionStart environment precedence layer", async (t) => {
  // arrange
  const mutatedKeys = [
    "CLAUDE_PROJECT_DIR",
    "CLAUDE_PLUGIN_ROOT",
    "CLAUDE_PLUGIN_DATA",
    "PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH",
    "CLAUDECODE",
    "CLAUDE_CODE_SESSION_ID",
    "CLAUDE_SESSION_ID",
    "CLAUDE_ENV_FILE",
    "CLAUDE_CODE_REMOTE",
    "P112_HOOK_ENV_INHERITED",
  ] as const;
  const priorEnvironment = mutatedKeys.map((key) => ({
    key,
    existed: Object.hasOwn(process.env, key),
    value: process.env[key],
  }));
  const restoreEnvironment = (): void => {
    for (const prior of priorEnvironment) {
      if (prior.existed) {
        process.env[prior.key] = prior.value;
      } else {
        Reflect.deleteProperty(process.env, prior.key);
      }
    }
  };

  t.after(restoreEnvironment);

  process.env.CLAUDE_PROJECT_DIR = "process-project";
  process.env.CLAUDE_PLUGIN_ROOT = "process-plugin-root";
  process.env.CLAUDE_PLUGIN_DATA = "process-plugin-data";
  process.env.PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH = "process-marker";
  process.env.CLAUDECODE = "process-claudecode";
  process.env.CLAUDE_CODE_SESSION_ID = "process-code-session";
  process.env.CLAUDE_SESSION_ID = "process-session";
  process.env.CLAUDE_ENV_FILE = "process-env-file";
  delete process.env.CLAUDE_CODE_REMOTE;
  process.env.P112_HOOK_ENV_INHERITED = "inherited-value";
  const { CLAUDE_EFFORT: _inheritedEffort, ...processInput } = inheritedByHook();
  const entry = {
    scope: "project",
    marketplace: "catalog",
    pluginId: "plugin-alpha",
    resolvedSource: asAbsolutePluginRoot("/plugins/plugin-alpha"),
    claudeEvent: "SessionStart",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "/bin/true" },
    declarationIndex: 4,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const translationContext = {
    sessionId: "session-alpha",
    transcriptPath: "/sessions/session-alpha.jsonl",
    cwd: "/work/project-alpha",
    ownSessionId: "session-alpha",
  } satisfies HookDispatchContext;
  const locations = locationsFor("project", "/scope/project-alpha");
  const extra = {
    PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH: "extra-marker",
    CLAUDECODE: "extra-claudecode",
    CLAUDE_CODE_SESSION_ID: "extra-code-session",
    CLAUDE_SESSION_ID: "extra-session",
    CLAUDE_ENV_FILE: "extra-env-file",
    P112_HOOK_ENV_EXTRA: "extra-only-value",
  } satisfies NodeJS.ProcessEnv;
  const expectedEnvironment = {
    ...processInput,
    CLAUDE_PROJECT_DIR: "/work/project-alpha",
    CLAUDE_PLUGIN_ROOT: "/plugins/plugin-alpha",
    CLAUDE_PLUGIN_DATA: path.join(
      "/scope/project-alpha",
      ".pi",
      "pi-claude-marketplace",
      "data",
      "catalog",
      "plugin-alpha",
    ),
    PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH: "extra-marker",
    CLAUDECODE: "1",
    CLAUDE_CODE_SESSION_ID: "session-alpha",
    CLAUDE_SESSION_ID: "session-alpha",
    CLAUDE_CODE_CHILD_SESSION: "1",
    CLAUDE_PID: String(process.pid),
    CLAUDE_ENV_FILE: path.join(
      "/scope/project-alpha",
      ".pi",
      "pi-claude-marketplace",
      "data",
      "_shared",
      "claude-env-session-alpha.env",
    ),
    P112_HOOK_ENV_EXTRA: "extra-only-value",
  } satisfies NodeJS.ProcessEnv;

  // act
  const environment = await prepareHookEnv(entry, translationContext, locations, {
    plan: {},
    extra,
  });
  restoreEnvironment();

  // assert
  assert.deepStrictEqual(environment, expectedEnvironment);
  assert.strictEqual(Object.hasOwn(environment, "CLAUDE_CODE_REMOTE"), false);
  assert.deepStrictEqual(
    mutatedKeys.map((key) => ({
      key,
      existed: Object.hasOwn(process.env, key),
      value: process.env[key],
    })),
    priorEnvironment,
  );
});

test("omits event-specific keys while preserving a user-scope inherited key", async (t) => {
  // arrange
  const mutatedKeys = [
    "PI_CODING_AGENT_DIR",
    "CLAUDE_PROJECT_DIR",
    "CLAUDE_PLUGIN_ROOT",
    "CLAUDE_PLUGIN_DATA",
    "CLAUDECODE",
    "CLAUDE_CODE_SESSION_ID",
    "CLAUDE_SESSION_ID",
    "CLAUDE_ENV_FILE",
    "CLAUDE_CODE_REMOTE",
    "P112_HOOK_ENV_UNKNOWN",
  ] as const;
  const priorEnvironment = mutatedKeys.map((key) => ({
    key,
    existed: Object.hasOwn(process.env, key),
    value: process.env[key],
  }));
  const restoreEnvironment = (): void => {
    for (const prior of priorEnvironment) {
      if (prior.existed) {
        process.env[prior.key] = prior.value;
      } else {
        Reflect.deleteProperty(process.env, prior.key);
      }
    }
  };

  t.after(restoreEnvironment);

  process.env.PI_CODING_AGENT_DIR = "/scope/user-agent";
  process.env.CLAUDE_PROJECT_DIR = "process-project";
  process.env.CLAUDE_PLUGIN_ROOT = "process-plugin-root";
  process.env.CLAUDE_PLUGIN_DATA = "process-plugin-data";
  process.env.CLAUDECODE = "process-claudecode";
  process.env.CLAUDE_CODE_SESSION_ID = "process-code-session";
  process.env.CLAUDE_SESSION_ID = "process-session";
  delete process.env.CLAUDE_ENV_FILE;
  delete process.env.CLAUDE_CODE_REMOTE;
  process.env.P112_HOOK_ENV_UNKNOWN = "inherited-unknown-value";
  const { CLAUDE_EFFORT: _inheritedEffort, ...processInput } = inheritedByHook();
  const entry = {
    scope: "user",
    marketplace: "catalog",
    pluginId: "plugin-beta",
    resolvedSource: asAbsolutePluginRoot("/plugins/plugin-beta"),
    claudeEvent: "SessionEnd",
    matcher: { kind: "match-all" },
    rawMatcher: "shutdown",
    handlerDecl: { type: "command", command: "/bin/true" },
    declarationIndex: 7,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const translationContext = {
    sessionId: "session-beta",
    transcriptPath: "/sessions/session-beta.jsonl",
    cwd: "/work/project-beta",
    ownSessionId: "session-beta",
  } satisfies HookDispatchContext;
  const locations = locationsFor("user", "/ignored/project-root");
  const expectedEnvironment = {
    ...processInput,
    CLAUDE_PROJECT_DIR: "/work/project-beta",
    CLAUDE_PLUGIN_ROOT: "/plugins/plugin-beta",
    CLAUDE_PLUGIN_DATA: path.join(
      "/scope/user-agent",
      "pi-claude-marketplace",
      "data",
      "catalog",
      "plugin-beta",
    ),
    CLAUDECODE: "1",
    CLAUDE_CODE_SESSION_ID: "session-beta",
    CLAUDE_SESSION_ID: "session-beta",
    CLAUDE_CODE_CHILD_SESSION: "1",
    CLAUDE_PID: String(process.pid),
  } satisfies NodeJS.ProcessEnv;

  // act
  const environment = await prepareHookEnv(entry, translationContext, locations);
  restoreEnvironment();

  // assert
  assert.strictEqual(environment["P112_HOOK_ENV_UNKNOWN"], "inherited-unknown-value");
  assert.deepStrictEqual(environment, expectedEnvironment);
  assert.strictEqual(Object.hasOwn(environment, "CLAUDE_ENV_FILE"), false);
  assert.strictEqual(Object.hasOwn(environment, "CLAUDE_CODE_REMOTE"), false);
  assert.deepStrictEqual(
    mutatedKeys.map((key) => ({
      key,
      existed: Object.hasOwn(process.env, key),
      value: process.env[key],
    })),
    priorEnvironment,
  );
});

test("restores exact process properties after an unsafe plugin name is refused", async (t) => {
  // arrange
  const mutatedKeys = ["CLAUDE_CODE_REMOTE", "P112_HOOK_ENV_FAILURE"] as const;
  const priorEnvironment = mutatedKeys.map((key) => ({
    key,
    existed: Object.hasOwn(process.env, key),
    value: process.env[key],
  }));
  const restoreEnvironment = (): void => {
    for (const prior of priorEnvironment) {
      if (prior.existed) {
        process.env[prior.key] = prior.value;
      } else {
        Reflect.deleteProperty(process.env, prior.key);
      }
    }
  };

  t.after(restoreEnvironment);

  delete process.env.CLAUDE_CODE_REMOTE;
  process.env.P112_HOOK_ENV_FAILURE = "during-failure";
  const entry = {
    scope: "project",
    marketplace: "catalog",
    pluginId: "../escape",
    resolvedSource: asAbsolutePluginRoot("/plugins/plugin-invalid"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "Bash",
    handlerDecl: { type: "command", command: "/bin/true" },
    declarationIndex: 9,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const translationContext = {
    sessionId: "session-failure",
    transcriptPath: "/sessions/session-failure.jsonl",
    cwd: "/work/project-failure",
    ownSessionId: "session-failure",
  } satisfies HookDispatchContext;
  const locations = locationsFor("project", "/scope/project-failure");
  let environmentError: unknown;

  // act
  try {
    await prepareHookEnv(entry, translationContext, locations, {
      plan: {},
      extra: { P112_HOOK_ENV_FAILURE: "extra-failure" },
    });
  } catch (error) {
    environmentError = error;
  }

  restoreEnvironment();

  // assert
  assert.ok(environmentError instanceof Error);
  assert.strictEqual(
    environmentError.message,
    'pluginDataDir plugin name "../escape" "../escape" must not contain path separators.',
  );
  assert.deepStrictEqual(
    mutatedKeys.map((key) => ({
      key,
      existed: Object.hasOwn(process.env, key),
      value: process.env[key],
    })),
    priorEnvironment,
  );
});

test("gives the three path values that the hook environment exports", async () => {
  // arrange
  const entry = {
    scope: "project",
    marketplace: "catalog",
    pluginId: "plugin-paths",
    resolvedSource: asAbsolutePluginRoot("/plugins/plugin-paths"),
    claudeEvent: "UserPromptSubmit",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "/bin/true", args: [] },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const translationContext = {
    sessionId: "session-paths",
    ownSessionId: "session-paths",
    cwd: "/work/project-paths",
  };
  const locations = locationsFor("project", "/scope/project-paths");

  // act
  const vars = hookPathVars(entry, translationContext, locations);
  const environment = await prepareHookEnv(entry, translationContext, locations);

  // assert
  assert.deepStrictEqual(vars, {
    pluginRoot: "/plugins/plugin-paths",
    pluginData: path.join(
      "/scope/project-paths",
      ".pi",
      "pi-claude-marketplace",
      "data",
      "catalog",
      "plugin-paths",
    ),
    projectDir: "/work/project-paths",
  });
  assert.deepStrictEqual(
    {
      pluginRoot: environment.CLAUDE_PLUGIN_ROOT,
      pluginData: environment.CLAUDE_PLUGIN_DATA,
      projectDir: environment.CLAUDE_PROJECT_DIR,
    },
    vars,
  );
});

test("names the session variables by the hook-facing session and the env file by the own session (D-PG6-03)", async () => {
  // arrange
  const entry = {
    scope: "project",
    marketplace: "catalog",
    pluginId: "plugin-child",
    resolvedSource: asAbsolutePluginRoot("/plugins/plugin-child"),
    claudeEvent: "SessionStart",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "/bin/true" },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const locations = locationsFor("project", "/scope/project-child");
  const childContext = (ownSessionId: string): HookDispatchContext => ({
    sessionId: "main-session",
    transcriptPath: "/sessions/main-session.jsonl",
    cwd: "/work/project-child",
    ownSessionId,
  });
  const envFile = (sessionId: string): string =>
    path.join(
      "/scope/project-child",
      ".pi",
      "pi-claude-marketplace",
      "data",
      "_shared",
      `claude-env-${sessionId}.env`,
    );

  // act
  const environments = await Promise.all(
    ["first-child", "second-child"].map((own) =>
      prepareHookEnv(entry, childContext(own), locations),
    ),
  );

  // assert
  assert.deepStrictEqual(
    environments.map((environment) => ({
      CLAUDE_CODE_SESSION_ID: environment.CLAUDE_CODE_SESSION_ID,
      CLAUDE_SESSION_ID: environment.CLAUDE_SESSION_ID,
      CLAUDE_ENV_FILE: environment.CLAUDE_ENV_FILE,
    })),
    [
      {
        CLAUDE_CODE_SESSION_ID: "main-session",
        CLAUDE_SESSION_ID: "main-session",
        CLAUDE_ENV_FILE: envFile("first-child"),
      },
      {
        CLAUDE_CODE_SESSION_ID: "main-session",
        CLAUDE_SESSION_ID: "main-session",
        CLAUDE_ENV_FILE: envFile("second-child"),
      },
    ],
  );
});

// The process variables that a hook gets (D-CPL4-08), worked out apart from the
// production filter.
function inheritedByHook(): NodeJS.ProcessEnv {
  const tokenVariables = new Set([
    "ANTHROPIC_OAUTH_TOKEN",
    "CCR_AGENT_PROXY_TOKEN_FILE_DESCRIPTOR",
    "CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR",
    "CLAUDE_CODE_OAUTH_TOKEN",
    "CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR",
    "CLAUDE_CODE_WEBSOCKET_AUTH_FILE_DESCRIPTOR",
    "CLAUDE_TRUSTED_DEVICE_TOKEN",
  ]);
  return Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => !name.startsWith("OTEL_") && !tokenVariables.has(name),
    ),
  );
}

function optionEntry(options: RoutingEntry["options"]): RoutingEntry {
  return {
    scope: "project",
    marketplace: "catalog",
    pluginId: "plugin-options",
    resolvedSource: asAbsolutePluginRoot("/plugins/plugin-options"),
    claudeEvent: "UserPromptSubmit",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "/bin/true" },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options,
  };
}

function optionVariables(environment: NodeJS.ProcessEnv): Record<string, string | undefined> {
  return Object.fromEntries(
    Object.entries(environment).filter(([name]) => name.startsWith("CLAUDE_PLUGIN_OPTION_")),
  );
}

const OPTION_CONTEXT = {
  sessionId: "session-options",
  ownSessionId: "session-options",
  cwd: "/work/project-options",
};

for (const { claudeEvent, plan } of [
  { claudeEvent: "SessionStart", plan: { powerShell: true } },
  { claudeEvent: "FileChanged", plan: { powerShell: true } },
  { claudeEvent: "UserPromptSubmit", plan: {} },
] as const) {
  test(`removes inherited and injected Windows file variables from an ineligible ${claudeEvent} hook`, async (t) => {
    // arrange
    inheritEnvironment(t, { CLAUDE_ENV_FILE: "parent.env" });
    const entry = { ...optionEntry(resolveOptions(undefined)), claudeEvent };
    const locations = locationsFor("project", "/scope/project-options");

    // act
    const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations, {
      plan,
      platform: "win32",
      extra: { CLAUDE_ENV_FILE: "injected.env", Claude_Env_File: "alias.env" },
    });

    // assert
    assert.deepStrictEqual(ownValues(environment, ["CLAUDE_ENV_FILE", "Claude_Env_File"]), {});
    assert.strictEqual(process.env.CLAUDE_ENV_FILE, "parent.env");
  });
}

test("shares the user scope file across SessionStart and FileChanged for one child", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "user-hook-file-");
  inheritEnvironment(t, { CLAUDE_ENV_FILE: "parent.env" });
  const locations = locationsFor("user", cwd);
  const entry = { ...optionEntry(resolveOptions(undefined)), scope: "user" } satisfies RoutingEntry;
  const context = { ...OPTION_CONTEXT, ownSessionId: "first-child" };
  const file = path.join(
    agentDir,
    "pi-claude-marketplace",
    "data",
    "_shared",
    "claude-env-first-child.env",
  );

  // act
  const start = await prepareHookEnv({ ...entry, claudeEvent: "SessionStart" }, context, locations);
  const change = await prepareHookEnv(
    { ...entry, claudeEvent: "FileChanged" },
    context,
    locations,
    {
      plan: {},
      extra: { CLAUDE_ENV_FILE: "injected.env" },
    },
  );

  // assert
  assert.deepStrictEqual([start.CLAUDE_ENV_FILE, change.CLAUDE_ENV_FILE], [file, file]);
  assert.deepStrictEqual(await readdir(path.dirname(file)), []);
});

test("refuses a FileChanged environment path outside the scope", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "invalid-hook-path-");
  const entry = {
    ...optionEntry(resolveOptions(undefined)),
    claudeEvent: "FileChanged",
  } satisfies RoutingEntry;
  const locations = locationsFor("project", cwd);
  const context = { ...OPTION_CONTEXT, ownSessionId: "bad/../../../outside" };

  // act & assert
  await assert.rejects(() => prepareHookEnv(entry, context, locations), PathContainmentError);
});

test("refuses to create a FileChanged directory through a symlink", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "linked-hook-path-");
  const locations = locationsFor("project", cwd);
  const entry = {
    ...optionEntry(resolveOptions(undefined)),
    claudeEvent: "FileChanged",
  } satisfies RoutingEntry;
  await mkdir(locations.extensionRoot, { recursive: true });
  await symlink(agentDir, locations.dataRoot, "junction");

  // act & assert
  await assert.rejects(() => prepareHookEnv(entry, OPTION_CONTEXT, locations), SymlinkRefusedError);
});

test("D-PG10-10: exports each option that has a default as CLAUDE_PLUGIN_OPTION_KEY", async () => {
  // arrange
  const entry = optionEntry(
    resolveOptions({
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
      retries: { type: "number", title: "Retries", description: "The retries.", default: 3 },
      "dry-run": { type: "boolean", title: "Dry", description: "Dry run.", default: false },
      note: { type: "string", title: "Note", description: "A note." },
    }),
  );
  const locations = locationsFor("project", "/scope/project-options");

  // act
  const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations);

  // assert
  assert.deepStrictEqual(optionVariables(environment), {
    CLAUDE_PLUGIN_OPTION_MODE: "fast",
    CLAUDE_PLUGIN_OPTION_RETRIES: "3",
    CLAUDE_PLUGIN_OPTION_DRY_RUN: "false",
  });
});

test("D-CPL4-08: leaves out inherited token and telemetry variables and keeps what the extension adds", async (t) => {
  // arrange
  const inherited = {
    CLAUDE_CODE_OAUTH_TOKEN: "login-of-the-user",
    OTEL_EXPORTER_OTLP_HEADERS: "header-of-the-user",
    REVIEW_LANGUAGE: "french",
  };
  inheritEnvironment(t, inherited);
  const entry = optionEntry(
    resolveOptions({
      otel_mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
    }),
  );
  const locations = locationsFor("project", "/scope/project-options");

  // act
  const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations, {
    plan: {},
    extra: { OTEL_SERVICE_NAME: "lane-value" },
  });

  // assert
  assert.strictEqual(Object.hasOwn(environment, "CLAUDE_CODE_OAUTH_TOKEN"), false);
  assert.strictEqual(Object.hasOwn(environment, "OTEL_EXPORTER_OTLP_HEADERS"), false);
  assert.strictEqual(environment.REVIEW_LANGUAGE, "french");
  assert.strictEqual(environment.CLAUDE_PLUGIN_OPTION_OTEL_MODE, "fast");
  assert.strictEqual(environment.OTEL_SERVICE_NAME, "lane-value");
  assert.strictEqual(process.env.CLAUDE_CODE_OAUTH_TOKEN, "login-of-the-user");
});

test("D-PG10-10: exports no option variable for a plugin that declares no options", async () => {
  // arrange
  const entry = optionEntry(resolveOptions(undefined));
  const locations = locationsFor("project", "/scope/project-options");

  // act
  const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations);

  // assert
  assert.deepStrictEqual(optionVariables(environment), {});
});

test("D-PG10-10: gives two keys that differ only in letter case the later key's value", async () => {
  // arrange
  const entry = optionEntry(
    resolveOptions({
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
      MODE: { type: "string", title: "Mode", description: "The mode.", default: "slow" },
    }),
  );
  const locations = locationsFor("project", "/scope/project-options");

  // act
  const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations);

  // assert
  assert.deepStrictEqual(optionVariables(environment), { CLAUDE_PLUGIN_OPTION_MODE: "slow" });
});

test("D-PO1-04: gives no variable of a refused option over an inherited and a lane value", async (t) => {
  // arrange
  inheritEnvironment(t, {
    CLAUDE_PLUGIN_OPTION_MODE: "from-shell",
    CLAUDE_PLUGIN_OPTION_OTHER: "kept",
  });
  const entry = optionEntry(
    resolveOptions(
      {
        mode: { type: "number", title: "Mode", description: "The mode.", default: 1 },
        level: { type: "string", title: "Level", description: "The level.", default: "high" },
      },
      { kind: "values", values: new Map([["mode", "not-a-number"]]) },
    ),
  );
  const locations = locationsFor("project", "/scope/project-options");

  // act
  const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations, {
    plan: {},
    extra: { CLAUDE_PLUGIN_OPTION_MODE: "from-lane" },
  });

  // assert
  assert.deepStrictEqual(optionVariables(environment), {
    CLAUDE_PLUGIN_OPTION_OTHER: "kept",
    CLAUDE_PLUGIN_OPTION_LEVEL: "high",
  });
});

test("D-PO1-04: gives no variable when one of two keys that share its name is refused", async () => {
  // arrange
  const entry = optionEntry(
    resolveOptions(
      {
        ab: { type: "string", title: "Lower", description: "The lower.", default: "low" },
        AB: { type: "number", title: "Upper", description: "The upper.", default: 1 },
      },
      { kind: "values", values: new Map([["AB", "not-a-number"]]) },
    ),
  );
  const locations = locationsFor("project", "/scope/project-options");

  // act
  const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations);

  // assert
  assert.deepStrictEqual(optionVariables(environment), {});
});

test("D-PO1-04: a refused undeclared key leaves the variable of the declared option that shares it, and takes its own", async (t) => {
  // arrange
  inheritEnvironment(t, { CLAUDE_PLUGIN_OPTION_EXTRA: "from-shell" });
  const long = "漢".repeat(50_000);
  const entry = optionEntry(
    resolveOptions(
      { MODE: { type: "string", title: "Mode", description: "The mode." } },
      {
        kind: "values",
        values: new Map([
          ["MODE", "good"],
          ["mode", long],
          ["extra", long],
        ]),
      },
    ),
  );
  const locations = locationsFor("project", "/scope/project-options");

  // act
  const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations);

  // assert
  assert.deepStrictEqual(optionVariables(environment), { CLAUDE_PLUGIN_OPTION_MODE: "good" });
});

test("D-PO1-04: gives no option variable at all when the record's options do not parse", async (t) => {
  // arrange
  inheritEnvironment(t, { CLAUDE_PLUGIN_OPTION_MODE: "from-shell" });
  const entry = optionEntry({ ...resolveOptions({}), unreadable: true });
  const locations = locationsFor("project", "/scope/project-options");

  // act
  const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations, {
    plan: {},
    extra: { CLAUDE_PLUGIN_OPTION_LEVEL: "from-lane" },
  });

  // assert
  assert.deepStrictEqual(optionVariables(environment), {});
});

test("D-PG10-10: sets option variables over the process and under the lane and session", async (t) => {
  // arrange
  const mutatedKeys = ["CLAUDE_PLUGIN_OPTION_MODE", "CLAUDE_PLUGIN_OPTION_LEVEL"] as const;
  const priorEnvironment = mutatedKeys.map((key) => ({
    key,
    existed: Object.hasOwn(process.env, key),
    value: process.env[key],
  }));
  t.after(() => {
    for (const prior of priorEnvironment) {
      if (prior.existed) {
        process.env[prior.key] = prior.value;
      } else {
        Reflect.deleteProperty(process.env, prior.key);
      }
    }
  });
  process.env.CLAUDE_PLUGIN_OPTION_MODE = "process-mode";
  process.env.CLAUDE_PLUGIN_OPTION_LEVEL = "process-level";
  const entry = optionEntry(
    resolveOptions({
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
      level: { type: "string", title: "Level", description: "The level.", default: "high" },
      root: { type: "string", title: "Root", description: "The root.", default: "/elsewhere" },
    }),
  );
  const locations = locationsFor("project", "/scope/project-options");

  // act
  const environment = await prepareHookEnv(entry, OPTION_CONTEXT, locations, {
    plan: {},
    extra: { CLAUDE_PLUGIN_OPTION_LEVEL: "lane-level" },
  });

  // assert
  assert.deepStrictEqual(
    {
      options: optionVariables(environment),
      pluginRoot: environment.CLAUDE_PLUGIN_ROOT,
      session: environment.CLAUDE_SESSION_ID,
    },
    {
      options: {
        CLAUDE_PLUGIN_OPTION_MODE: "fast",
        CLAUDE_PLUGIN_OPTION_LEVEL: "lane-level",
        CLAUDE_PLUGIN_OPTION_ROOT: "/elsewhere",
      },
      pluginRoot: "/plugins/plugin-options",
      session: "session-options",
    },
  );
});

const VARIABLE_CONTEXT = {
  sessionId: "session-variables",
  ownSessionId: "session-variables",
  cwd: "/work/project-variables",
};

// Sets the given process variables for one case, undefined meaning absent,
// and restores each one's prior state when the case ends.
function inheritEnvironment(
  t: TestContext,
  inherited: Readonly<Record<string, string | undefined>>,
): void {
  const priorEnvironment = Object.keys(inherited).map((key) => ({
    key,
    existed: Object.hasOwn(process.env, key),
    value: process.env[key],
  }));
  t.after(() => {
    for (const prior of priorEnvironment) {
      if (prior.existed) {
        process.env[prior.key] = prior.value;
      } else {
        Reflect.deleteProperty(process.env, prior.key);
      }
    }
  });
  for (const [key, value] of Object.entries(inherited)) {
    if (value === undefined) {
      Reflect.deleteProperty(process.env, key);
    } else {
      process.env[key] = value;
    }
  }
}

function ownValues(
  environment: NodeJS.ProcessEnv,
  keys: readonly string[],
): Record<string, string | undefined> {
  return Object.fromEntries(
    keys.filter((key) => Object.hasOwn(environment, key)).map((key) => [key, environment[key]]),
  );
}

for (const inherited of [
  { CLAUDE_CODE_CHILD_SESSION: undefined, CLAUDE_PID: undefined },
  { CLAUDE_CODE_CHILD_SESSION: "0", CLAUDE_PID: "1" },
  { CLAUDE_CODE_CHILD_SESSION: "", CLAUDE_PID: "" },
]) {
  test(`HVAR-01: gives CLAUDE_CODE_CHILD_SESSION=1 and the Pi pid over inherited ${JSON.stringify(inherited)}`, async (t) => {
    // arrange
    inheritEnvironment(t, inherited);
    const processBefore = { ...process.env };
    const locations = locationsFor("project", "/scope/project-variables");

    // act
    const environment = await prepareHookEnv(
      optionEntry(resolveOptions(undefined)),
      VARIABLE_CONTEXT,
      locations,
    );

    // assert
    assert.deepStrictEqual(ownValues(environment, ["CLAUDE_CODE_CHILD_SESSION", "CLAUDE_PID"]), {
      CLAUDE_CODE_CHILD_SESSION: "1",
      CLAUDE_PID: String(process.pid),
    });
    assert.deepStrictEqual({ ...process.env }, processBefore);
  });
}

for (const level of ["low", "medium", "high", "xhigh", "max"] as const) {
  test(`HVAR-02: gives CLAUDE_EFFORT=${level} for the session level ${level} over an inherited value`, async (t) => {
    // arrange
    inheritEnvironment(t, { CLAUDE_EFFORT: "inherited-effort" });
    const processBefore = { ...process.env };
    const locations = locationsFor("project", "/scope/project-variables");

    // act
    const environment = await prepareHookEnv(
      optionEntry(resolveOptions(undefined)),
      { ...VARIABLE_CONTEXT, effort: { level } },
      locations,
    );

    // assert
    assert.deepStrictEqual(ownValues(environment, ["CLAUDE_EFFORT"]), { CLAUDE_EFFORT: level });
    assert.deepStrictEqual({ ...process.env }, processBefore);
  });
}

test("HVAR-02: removes an inherited CLAUDE_EFFORT when the session has no level", async (t) => {
  // arrange
  inheritEnvironment(t, { CLAUDE_EFFORT: "max" });
  const processBefore = { ...process.env };
  const locations = locationsFor("project", "/scope/project-variables");

  // act
  const environment = await prepareHookEnv(
    optionEntry(resolveOptions(undefined)),
    VARIABLE_CONTEXT,
    locations,
  );

  // assert
  assert.deepStrictEqual(ownValues(environment, ["CLAUDE_EFFORT"]), {});
  assert.deepStrictEqual({ ...process.env }, processBefore);
});

test("HVAR-01, HVAR-02: keeps the per-hook values over a lane addition that names them", async () => {
  // arrange
  const locations = locationsFor("project", "/scope/project-variables");

  // act
  const environment = await prepareHookEnv(
    optionEntry(resolveOptions(undefined)),
    { ...VARIABLE_CONTEXT, effort: { level: "medium" } },
    locations,
    {
      plan: {},
      extra: {
        CLAUDE_CODE_CHILD_SESSION: "lane",
        CLAUDE_PID: "lane-pid",
        CLAUDE_EFFORT: "lane-effort",
      },
    },
  );

  // assert
  assert.deepStrictEqual(
    ownValues(environment, ["CLAUDE_CODE_CHILD_SESSION", "CLAUDE_PID", "CLAUDE_EFFORT"]),
    {
      CLAUDE_CODE_CHILD_SESSION: "1",
      CLAUDE_PID: String(process.pid),
      CLAUDE_EFFORT: "medium",
    },
  );
});

for (const { inherited, expected } of [
  { inherited: "1", expected: { CLAUDE_CODE_SESSION_ATTENDED: "1" } },
  { inherited: "", expected: { CLAUDE_CODE_SESSION_ATTENDED: "" } },
  { inherited: undefined, expected: {} },
]) {
  test(`D-RG1-01: passes an inherited CLAUDE_CODE_SESSION_ATTENDED of ${JSON.stringify(inherited)} through unchanged`, async (t) => {
    // arrange
    inheritEnvironment(t, { CLAUDE_CODE_SESSION_ATTENDED: inherited });
    const processBefore = { ...process.env };
    const locations = locationsFor("project", "/scope/project-variables");

    // act
    const environment = await prepareHookEnv(
      optionEntry(resolveOptions(undefined)),
      { ...VARIABLE_CONTEXT, effort: { level: "high" } },
      locations,
    );

    // assert
    assert.deepStrictEqual(ownValues(environment, ["CLAUDE_CODE_SESSION_ATTENDED"]), expected);
    assert.deepStrictEqual({ ...process.env }, processBefore);
  });
}

const SKILL_ORIGIN = {
  kind: "skill",
  skill: "demo-guard",
  start: 1,
  group: 0,
  handler: 0,
} as const;

for (const inherited of [undefined, "", "/inherited/data"]) {
  test(`D-RG10-03: gives a skill hook the plugin root and the project directory but no CLAUDE_PLUGIN_DATA over inherited ${JSON.stringify(inherited)}`, async (t) => {
    // arrange
    inheritEnvironment(t, { CLAUDE_PLUGIN_DATA: inherited });
    const processBefore = { ...process.env };
    const entry = { ...optionEntry(resolveOptions(undefined)), origin: SKILL_ORIGIN };
    const locations = locationsFor("project", "/scope/project-variables");

    // act
    const environment = await prepareHookEnv(entry, VARIABLE_CONTEXT, locations, {
      plan: {},
      extra: { CLAUDE_PLUGIN_DATA: "/lane/data" },
    });

    // assert
    assert.deepStrictEqual(
      ownValues(environment, ["CLAUDE_PLUGIN_ROOT", "CLAUDE_PLUGIN_DATA", "CLAUDE_PROJECT_DIR"]),
      {
        CLAUDE_PLUGIN_ROOT: "/plugins/plugin-options",
        CLAUDE_PROJECT_DIR: "/work/project-variables",
      },
    );
    assert.deepStrictEqual({ ...process.env }, processBefore);
  });
}

test("D-RG10-03: asks for the plugin data directory of a plugin hook and not of a skill hook", async () => {
  // arrange
  const asked: string[][] = [];
  const locations = {
    ...locationsFor("project", "/scope/project-variables"),
    pluginDataDir: (marketplace: string, plugin: string): Promise<string> => {
      asked.push([marketplace, plugin]);
      return Promise.resolve("/asked");
    },
  } satisfies ScopedLocations;
  const pluginEntry = optionEntry(resolveOptions(undefined));

  // act
  const skillEnvironment = await prepareHookEnv(
    { ...pluginEntry, origin: SKILL_ORIGIN },
    VARIABLE_CONTEXT,
    locations,
  );
  const askedForSkill = asked.length;
  const pluginEnvironment = await prepareHookEnv(pluginEntry, VARIABLE_CONTEXT, locations);

  // assert
  assert.deepStrictEqual(
    {
      askedForSkill,
      asked,
      skillData: Object.hasOwn(skillEnvironment, "CLAUDE_PLUGIN_DATA"),
      pluginData: pluginEnvironment.CLAUDE_PLUGIN_DATA,
    },
    {
      askedForSkill: 0,
      asked: [["catalog", "plugin-options"]],
      skillData: false,
      pluginData: path.join(
        "/scope/project-variables",
        ".pi",
        "pi-claude-marketplace",
        "data",
        "catalog",
        "plugin-options",
      ),
    },
  );
});
