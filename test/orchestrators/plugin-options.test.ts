import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { createPluginOptionVariables } from "../../extensions/pi-claude-marketplace/orchestrators/plugin-options.ts";
import { readSavedOptions } from "../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import {
  loadState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import {
  marketplaceRecord,
  pluginRecord,
  savedKey,
  seedState,
  stateFor,
} from "./scope-state-seeds.ts";

import type {
  PluginOptionDeps,
  PluginOptionVariables,
} from "../../extensions/pi-claude-marketplace/orchestrators/plugin-options.ts";
import type { PluginInstallRecord } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { TestContext } from "node:test";

const SPLIT = "{env:PI_CLAUDE_MARKETPLACE_EMPTY}";

function ownedName(scope: string, marketplace: string, plugin: string, key: string): string {
  const joined = [scope, marketplace, plugin, key].join("\0");
  const hex = createHash("sha256").update(joined).digest("hex").slice(0, 16);
  return `PI_CLAUDE_MARKETPLACE_OPTION_${hex}`;
}

function option(extra: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  return { type: "string", title: "Option", description: "An option.", ...extra };
}

function optionsRecord(
  resolvedSource: string,
  enabled: boolean,
  userConfig: Readonly<Record<string, unknown>>,
): PluginInstallRecord {
  return { ...pluginRecord(resolvedSource, enabled), userConfig };
}

interface OptionScope {
  readonly env: NodeJS.ProcessEnv;
  readonly reads: string[];
  /** The scope root of each read of the user's saved values. */
  readonly savedReads: string[];
  readonly deps: PluginOptionDeps;
  readonly userRoot: string;
  readonly projectRoot: string;
  readonly cwd: string;
  /** Pi's agent folder, which holds the user's config file. */
  readonly agentDir: string;
}

async function createOptionScope(t: TestContext, label: string): Promise<OptionScope> {
  const { agentDir, cwd } = await createHermeticEnvironment(t, `plugin-options-${label}-`);
  const env: NodeJS.ProcessEnv = {};
  const reads: string[] = [];
  const savedReads: string[] = [];
  return {
    env,
    reads,
    savedReads,
    deps: {
      env,
      loadState: async (extensionRoot) => {
        reads.push(extensionRoot);
        return loadState(extensionRoot);
      },
      readSavedOptions: async (user) => {
        savedReads.push(user.scopeRoot);
        return readSavedOptions(user);
      },
    },
    userRoot: path.join(agentDir, "pi-claude-marketplace"),
    projectRoot: path.join(cwd, ".pi", "pi-claude-marketplace"),
    cwd,
    agentDir,
  };
}

/**
 * Writes the user's config file with the saved options of each named plugin of
 * the marketplace in the folder `sourceRoot`.
 */
async function seedSavedOptions(
  scope: OptionScope,
  plugins: Readonly<Record<string, unknown>>,
  sourceRoot = "/marketplaces/catalog",
): Promise<void> {
  const pluginConfigs = Object.fromEntries(
    Object.entries(plugins).map(([id, options]) => [savedKey(id, sourceRoot), { options }]),
  );
  await mkdir(scope.agentDir, { recursive: true });
  await writeFile(
    path.join(scope.agentDir, "claude-plugins.json"),
    JSON.stringify({ pluginConfigs }),
  );
}

/**
 * Writes the user's secrets file with the secrets of each named plugin of the
 * marketplace in the folder `sourceRoot`.
 */
async function seedSecrets(
  scope: OptionScope,
  plugins: Readonly<Record<string, unknown>>,
  sourceRoot: string,
): Promise<void> {
  const pluginSecrets = Object.fromEntries(
    Object.entries(plugins).map(([id, options]) => [savedKey(id, sourceRoot), { options }]),
  );
  await writeFile(
    path.join(scope.agentDir, "claude-plugins.secrets.json"),
    JSON.stringify({ pluginSecrets }),
  );
}

const UNREADABLE_STATE = "{ not json";

async function seedUnreadableState(extensionRoot: string): Promise<void> {
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(path.join(extensionRoot, "state.json"), UNREADABLE_STATE, "utf8");
}

function parseErrorOf(text: string): string {
  try {
    JSON.parse(text);
  } catch (err) {
    if (err instanceof Error) {
      return err.message;
    }
  }

  throw new Error("expected the text not to parse");
}

test("D-PG10-11: the user-scope apply sets one escaped variable per option of each enabled user record and keeps the project's names", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "user");
  const projectName = ownedName("project", "catalog", "alpha", "mode");
  scope.env[projectName] = "project";
  scope.env.PI_CLAUDE_MARKETPLACE_OPTIONS = `project:${projectName}`;
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, {
        mode: option({ default: "fast" }),
        note: option({ required: false }),
      }),
      beta: optionsRecord("/plugins/beta", true, { mode: option({ default: "{env:HOME}" }) }),
      off: optionsRecord("/plugins/off", false, { mode: option({ default: "slow" }) }),
      plain: pluginRecord("/plugins/plain", true),
    }),
  );
  const alphaMode = ownedName("user", "catalog", "alpha", "mode");
  const alphaNote = ownedName("user", "catalog", "alpha", "note");
  const betaMode = ownedName("user", "catalog", "beta", "mode");
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyUserScope();

  // assert
  assert.deepStrictEqual(scope.env, {
    [projectName]: "project",
    [alphaMode]: "fast",
    [alphaNote]: "",
    [betaMode]: `{env:${SPLIT}HOME}`,
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${alphaMode},user:${alphaNote},user:${betaMode},project:${projectName}`,
  });
  assert.deepStrictEqual(scope.reads, [scope.userRoot]);
});

test("D-PO-06: a variable holds the value saved for the source of the marketplace and not that of another source", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "two-sources");
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, { mode: option({ default: "fast" }) }),
    }),
  );
  const pluginConfigs = {
    [savedKey("alpha@catalog", "/elsewhere")]: { options: { mode: "of another source" } },
    [savedKey("alpha@catalog", "/marketplaces/catalog")]: { options: { mode: "slow" } },
  };
  await writeFile(
    path.join(scope.agentDir, "claude-plugins.json"),
    JSON.stringify({ pluginConfigs }),
  );

  // act
  await createPluginOptionVariables(scope.deps).applyUserScope();

  // assert
  assert.strictEqual(scope.env[ownedName("user", "catalog", "alpha", "mode")], "slow");
});

test("D-PG10-23: the load apply in a trusted project sets both scopes, two plugins with one key get two names, and a repeated apply changes nothing", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "trusted");
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, { mode: option({ default: "user-fast" }) }),
    }),
  );
  await seedState(scope.projectRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: marketplaceRecord("catalog", "project", "/marketplaces/catalog", {
        alpha: optionsRecord("/plugins/alpha", true, { mode: option({ default: "alpha-fast" }) }),
        beta: optionsRecord("/plugins/beta", true, { mode: option({ default: "beta-slow" }) }),
      }),
    },
  });
  const userAlpha = ownedName("user", "catalog", "alpha", "mode");
  const projectAlpha = ownedName("project", "catalog", "alpha", "mode");
  const projectBeta = ownedName("project", "catalog", "beta", "mode");
  const expectedEnv = {
    [userAlpha]: "user-fast",
    [projectAlpha]: "alpha-fast",
    [projectBeta]: "beta-slow",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${userAlpha},project:${projectAlpha},project:${projectBeta}`,
  };
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyForLoad(scope.cwd, true);
  const envAfterFirst = { ...scope.env };
  await optionVariables.applyForLoad(scope.cwd, true);

  // assert
  assert.deepStrictEqual(envAfterFirst, expectedEnv);
  assert.deepStrictEqual(scope.env, expectedEnv);
  assert.deepStrictEqual(scope.reads, [
    scope.userRoot,
    scope.projectRoot,
    scope.userRoot,
    scope.projectRoot,
  ]);
});

test("D-PG10-23: the load apply in an untrusted project does not open the project state and removes the project's names", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "untrusted");
  await seedUnreadableState(scope.projectRoot);
  const projectName = ownedName("project", "catalog", "alpha", "mode");
  scope.env[projectName] = "project";
  scope.env.PI_CLAUDE_MARKETPLACE_OPTIONS = `project:${projectName}`;
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, { mode: option({ default: "fast" }) }),
    }),
  );
  const userAlpha = ownedName("user", "catalog", "alpha", "mode");
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyForLoad(scope.cwd, false);

  // assert
  assert.deepStrictEqual(scope.env, {
    [userAlpha]: "fast",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${userAlpha}`,
  });
  assert.deepStrictEqual(scope.reads, [scope.userRoot]);
});

test("D-PG10-23 / NFR-2: a scope whose state cannot be read keeps its names, is debug-logged, and the other scope is applied", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "unreadable");
  const consoleError = t.mock.method(console, "error", () => undefined);
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previousDebug === undefined) {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  await seedUnreadableState(scope.userRoot);
  const userName = ownedName("user", "catalog", "alpha", "mode");
  scope.env[userName] = "kept";
  scope.env.PI_CLAUDE_MARKETPLACE_OPTIONS = `user:${userName}`;
  await seedState(
    scope.projectRoot,
    stateFor("project", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, { mode: option({ default: "fast" }) }),
    }),
  );
  const projectAlpha = ownedName("project", "catalog", "alpha", "mode");
  // The parser's wording differs between Node releases, so it is read back here.
  const parseCause = parseErrorOf(UNREADABLE_STATE);
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyForLoad(scope.cwd, true);

  // assert
  assert.deepStrictEqual(scope.env, {
    [userName]: "kept",
    [projectAlpha]: "fast",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${userName},project:${projectAlpha}`,
  });
  assert.deepStrictEqual(
    consoleError.mock.calls.map(({ arguments: [line] }) => String(line)),
    [
      `[env] plugin options: kept the user scope's variables: state.json at state.json is not valid JSON: ${parseCause}`,
    ],
  );
});

test("D-PG10-11: before any load, the apply after a command applies the user scope only", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "again-before-load");
  const projectName = ownedName("project", "catalog", "alpha", "mode");
  scope.env[projectName] = "project";
  scope.env.PI_CLAUDE_MARKETPLACE_OPTIONS = `project:${projectName}`;
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, { mode: option({ default: "fast" }) }),
    }),
  );
  const userAlpha = ownedName("user", "catalog", "alpha", "mode");
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyAgain();

  // assert
  assert.deepStrictEqual(scope.env, {
    [projectName]: "project",
    [userAlpha]: "fast",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${userAlpha},project:${projectName}`,
  });
  assert.deepStrictEqual(scope.reads, [scope.userRoot]);
});

// One enabled `alpha` with the option `mode` in each scope, its default the scope's name.
async function seedBothScopes(scope: OptionScope): Promise<void> {
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, { mode: option({ default: "user" }) }),
    }),
  );
  await seedState(
    scope.projectRoot,
    stateFor("project", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, { mode: option({ default: "project" }) }),
    }),
  );
}

test("D-PG10-11 / D-PG10-23: the apply after a command reads the project of the last load when it was trusted", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "again-trusted");
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyForLoad(scope.cwd, true);
  await seedBothScopes(scope);
  scope.reads.length = 0;
  const userAlpha = ownedName("user", "catalog", "alpha", "mode");
  const projectAlpha = ownedName("project", "catalog", "alpha", "mode");

  // act
  await optionVariables.applyAgain();

  // assert
  assert.deepStrictEqual(scope.env, {
    [userAlpha]: "user",
    [projectAlpha]: "project",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${userAlpha},project:${projectAlpha}`,
  });
  assert.deepStrictEqual(scope.reads, [scope.userRoot, scope.projectRoot]);
});

test("D-PG10-11 / D-PG10-23: the apply after a command leaves the project out when the last load did not trust it", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "again-untrusted");
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyForLoad(scope.cwd, false);
  await seedBothScopes(scope);
  scope.reads.length = 0;
  const userAlpha = ownedName("user", "catalog", "alpha", "mode");

  // act
  await optionVariables.applyAgain();

  // assert
  assert.deepStrictEqual(scope.env, {
    [userAlpha]: "user",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${userAlpha}`,
  });
  assert.deepStrictEqual(scope.reads, [scope.userRoot]);
});

test("D-SI-01 / D-PG10-23: a variable of the user scope's store is named by the scope of its marketplace record", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "record-scope");
  const mode = { mode: option({ default: "fast" }), key: option({ required: true }) };
  const plugins = { alpha: optionsRecord("/plugins/alpha", true, mode) };
  await seedState(scope.userRoot, stateFor("project", "/marketplaces/catalog", plugins));
  const projectMode = ownedName("project", "catalog", "alpha", "mode");
  const projectKey = ownedName("project", "catalog", "alpha", "key");
  scope.env[projectKey] = "earlier";
  scope.env.PI_CLAUDE_MARKETPLACE_OPTIONS = `user:${projectKey}`;
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyAgain();
  const afterCommand = { ...scope.env };
  await optionVariables.applyForLoad(scope.cwd, false);

  // assert
  assert.deepStrictEqual(afterCommand, {
    [projectMode]: "fast",
    [projectKey]: "earlier",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${projectMode},user:${projectKey}`,
  });
  assert.deepStrictEqual(scope.env, {
    [projectMode]: "fast",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${projectMode}`,
  });
});

test("D-PG10-11: the next apply removes the names of a plugin that is uninstalled or disabled, or no longer declares the option", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "again-gone");
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, { mode: option({ default: "fast" }) }),
      beta: optionsRecord("/plugins/beta", true, { mode: option({ default: "fast" }) }),
      gamma: optionsRecord("/plugins/gamma", true, {
        mode: option({ default: "fast" }),
        retries: option({ default: "3" }),
      }),
    }),
  );
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyUserScope();
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      beta: optionsRecord("/plugins/beta", false, { mode: option({ default: "fast" }) }),
      gamma: optionsRecord("/plugins/gamma", true, { mode: option({ default: "fast" }) }),
    }),
  );
  const gammaMode = ownedName("user", "catalog", "gamma", "mode");

  // act
  await optionVariables.applyAgain();

  // assert
  assert.deepStrictEqual(scope.env, {
    [gammaMode]: "fast",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${gammaMode}`,
  });
});

test("D-PO1-05: the user-scope apply sets a variable to the saved value, and to the default of an option with no saved value", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "saved-user");
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, {
        mode: option({ default: "fast" }),
        region: option({ default: "us" }),
        team: option({ required: true }),
      }),
    }),
  );
  await seedSavedOptions(scope, { "alpha@catalog": { mode: "slow", team: "blue" } });
  const mode = ownedName("user", "catalog", "alpha", "mode");
  const region = ownedName("user", "catalog", "alpha", "region");
  const team = ownedName("user", "catalog", "alpha", "team");
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyUserScope();

  // assert
  const { PI_CLAUDE_MARKETPLACE_OPTIONS: ledger, ...variables } = scope.env;
  assert.deepStrictEqual(variables, { [mode]: "slow", [region]: "us", [team]: "blue" });
  assert.deepStrictEqual(
    ledger?.split(",").sort(),
    [`user:${mode}`, `user:${region}`, `user:${team}`].sort(),
  );
  assert.deepStrictEqual(scope.savedReads, [scope.agentDir]);
});

test("D-PO1-05 / AVAR-05: a variable name inside a saved value or a default is filled from Pi's environment, and a credential name gives no text", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "filled");
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", true, {
        mode: option({ default: "${PI_CM_HOST}" }),
        note: option({}),
        team: option({}),
      }),
    }),
  );
  await seedSavedOptions(scope, {
    "alpha@catalog": { note: "[${AWS_SECRET_ACCESS_KEY}]", team: "${PI_CM_HOST}/{env:PI_CM_HOST}" },
  });
  scope.env.PI_CM_HOST = "example.org";
  scope.env.AWS_SECRET_ACCESS_KEY = "dummy-credential";
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyUserScope();

  // assert
  assert.deepStrictEqual(
    ["mode", "note", "team"].map((key) => scope.env[ownedName("user", "catalog", "alpha", key)]),
    ["example.org", "[]", "example.org/{env:{env:PI_CLAUDE_MARKETPLACE_EMPTY}PI_CM_HOST}"],
  );
});

test("D-PO1-01: a load gives the variables of both scopes the values of the user's file, from one read", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "saved-both");
  await seedBothScopes(scope);
  await seedSavedOptions(scope, { "alpha@catalog": { mode: "saved" } });
  await mkdir(path.join(scope.cwd, ".pi"), { recursive: true });
  await writeFile(
    path.join(scope.cwd, ".pi", "claude-plugins.json"),
    JSON.stringify({
      pluginConfigs: {
        [savedKey("alpha@catalog", "/marketplaces/catalog")]: {
          options: { mode: "of the project" },
        },
      },
    }),
  );
  const userAlpha = ownedName("user", "catalog", "alpha", "mode");
  const projectAlpha = ownedName("project", "catalog", "alpha", "mode");
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyForLoad(scope.cwd, true);

  // assert
  assert.deepStrictEqual(scope.env, {
    [userAlpha]: "saved",
    [projectAlpha]: "saved",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${userAlpha},project:${projectAlpha}`,
  });
  assert.deepStrictEqual(scope.savedReads, [scope.agentDir]);
});

test("D-PO1-03: each apply reads the saved values again, so a changed value arrives at the next one", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "saved-again");
  await seedBothScopes(scope);
  await seedSavedOptions(scope, { "alpha@catalog": { mode: "first" } });
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyUserScope();
  await seedSavedOptions(scope, { "alpha@catalog": { mode: "second" } });
  const userAlpha = ownedName("user", "catalog", "alpha", "mode");

  // act
  await optionVariables.applyAgain();

  // assert
  assert.deepStrictEqual(scope.env, {
    [userAlpha]: "second",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${userAlpha}`,
  });
  assert.deepStrictEqual(scope.savedReads, [scope.agentDir, scope.agentDir]);
});

// `alpha` of both scopes declares `count`, whose saved value fits, and the
// required `team`, which has a saved value.
async function seedCounted(scope: OptionScope): Promise<void> {
  const alpha = optionsRecord("/plugins/alpha", true, {
    count: option({ type: "number", default: 3 }),
    team: option({ required: true }),
  });
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha,
      beta: optionsRecord("/plugins/beta", true, { mode: option({ default: "fast" }) }),
    }),
  );
  await seedState(scope.projectRoot, stateFor("project", "/marketplaces/catalog", { alpha }));
  await seedSavedOptions(scope, { "alpha@catalog": { count: 5, team: "blue" } });
}

function countedNames(scope: "user" | "project"): { count: string; team: string } {
  return {
    count: ownedName(scope, "catalog", "alpha", "count"),
    team: ownedName(scope, "catalog", "alpha", "team"),
  };
}

test("D-PO1-06: the apply after a command keeps the variables of options that lost their usable values in both scopes, and the next load removes them", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "left");
  await seedCounted(scope);
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyForLoad(scope.cwd, true);
  await seedSavedOptions(scope, { "alpha@catalog": { count: "many" } });
  const user = countedNames("user");
  const project = countedNames("project");
  const beta = ownedName("user", "catalog", "beta", "mode");

  // act
  await optionVariables.applyAgain();
  const afterCommand = { ...scope.env };
  await optionVariables.applyAgain();
  const afterNextCommand = { ...scope.env };
  await optionVariables.applyForLoad(scope.cwd, true);

  // assert
  const left = {
    [user.count]: "5",
    [user.team]: "blue",
    [beta]: "fast",
    [project.count]: "5",
    [project.team]: "blue",
    PI_CLAUDE_MARKETPLACE_OPTIONS: [
      `user:${beta}`,
      `user:${user.count}`,
      `user:${user.team}`,
      `project:${project.count}`,
      `project:${project.team}`,
    ].join(","),
  };
  assert.deepStrictEqual([afterCommand, afterNextCommand], [left, left]);
  assert.deepStrictEqual(scope.env, {
    [beta]: "fast",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${beta}`,
  });
});

test("D-PO1-06: before any load, the apply after a command keeps such a variable, and a new start of the extension removes it", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "left-start");
  await seedCounted(scope);
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyUserScope();
  await seedSavedOptions(scope, { "alpha@catalog": { count: "many", team: "blue" } });
  const { count, team } = countedNames("user");

  // act
  await optionVariables.applyAgain();
  const afterCommand = [scope.env[count], scope.env[team]];
  await createPluginOptionVariables(scope.deps).applyUserScope();

  // assert
  assert.deepStrictEqual(
    [afterCommand, [scope.env[count], scope.env[team]]],
    [
      ["5", "blue"],
      [undefined, "blue"],
    ],
  );
});

test("D-PO1-06: the apply after a command adds no variable for an option that never had a usable value", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "never-set");
  await seedCounted(scope);
  await seedSavedOptions(scope, { "alpha@catalog": { count: "many" } });
  const beta = ownedName("user", "catalog", "beta", "mode");
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyAgain();

  // assert
  assert.deepStrictEqual(scope.env, {
    [beta]: "fast",
    PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${beta}`,
  });
});

test("D-PO1-06: the apply after a command removes the variables of a disabled plugin at once, a value that does not fit included", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "left-disabled");
  await seedCounted(scope);
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyUserScope();
  await seedState(
    scope.userRoot,
    stateFor("user", "/marketplaces/catalog", {
      alpha: optionsRecord("/plugins/alpha", false, {
        count: option({ type: "number", default: 3 }),
      }),
    }),
  );
  await seedSavedOptions(scope, { "alpha@catalog": { count: "many" } });

  // act
  await optionVariables.applyAgain();

  // assert
  assert.deepStrictEqual(scope.env, {});
});

/**
 * `alpha` in both scopes, whose server names the option `team` in an argument
 * and the required option `token` in its environment. pi-mcp-adapter expands a
 * leading `~` in an argument to the user's home.
 */
async function seedPathServer(scope: OptionScope): Promise<void> {
  const source = path.join(scope.cwd, "catalog");
  const pluginRoot = path.join(source, "alpha");
  await mkdir(pluginRoot, { recursive: true });
  const alpha: PluginInstallRecord = {
    ...optionsRecord(pluginRoot, true, {
      note: option({}),
      team: option({}),
      token: option({ required: true }),
    }),
    mcpServerConfigs: [
      {
        name: "tagged",
        config: {
          command: "srv",
          args: ["${user_config.team}"],
          env: { TOKEN: "${user_config.token}" },
        },
      },
    ],
  };
  await seedState(scope.userRoot, stateFor("user", source, { alpha }));
  await seedState(scope.projectRoot, stateFor("project", source, { alpha }));
}

test("D-PG10-11 / D-PO1-06: the apply after a command keeps the old value of an option whose new value is a path under the user's home for its server, and the next session point sets the new one", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "home-path");
  await seedPathServer(scope);
  await seedSavedOptions(
    scope,
    { "alpha@catalog": { note: "old", team: "blue" } },
    path.join(scope.cwd, "catalog"),
  );
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyForLoad(scope.cwd, true);
  await seedSavedOptions(
    scope,
    { "alpha@catalog": { note: "~/new", team: "~/tool" } },
    path.join(scope.cwd, "catalog"),
  );
  const names = (["user", "project"] as const).flatMap((of) =>
    ["note", "team"].map((key) => ownedName(of, "catalog", "alpha", key)),
  );

  // act
  await optionVariables.applyAgain();
  const afterCommand = names.map((name) => scope.env[name]);
  await optionVariables.applyForLoad(scope.cwd, true);

  // assert
  assert.deepStrictEqual(afterCommand, ["~/new", "blue", "~/new", "blue"]);
  assert.deepStrictEqual(
    names.map((name) => scope.env[name]),
    ["~/new", "~/tool", "~/new", "~/tool"],
  );
});

test("D-PG10-11 / D-PO1-06: the apply after a command keeps the old value when a variable inside the new one is set to a path under the user's home", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "home-path-filled");
  await seedPathServer(scope);
  await seedSavedOptions(
    scope,
    { "alpha@catalog": { team: "blue" } },
    path.join(scope.cwd, "catalog"),
  );
  scope.env.PI_CM_TOOLS = "~";
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyUserScope();
  await seedSavedOptions(
    scope,
    { "alpha@catalog": { team: "${PI_CM_TOOLS}/tool" } },
    path.join(scope.cwd, "catalog"),
  );

  // act
  await optionVariables.applyAgain();

  // assert
  assert.strictEqual(scope.env[ownedName("user", "catalog", "alpha", "team")], "blue");
});

for (const { label, saved } of [
  { label: "its value is gone", saved: { "alpha@catalog": { note: "new" } } },
  { label: "the plugin's saved values cannot be read", saved: { "alpha@catalog": null } },
]) {
  test(`D-PO1-06: the apply after a command keeps the value of a saved key that the plugin does not declare and its server names, when ${label}`, async (t) => {
    // arrange
    const scope = await createOptionScope(t, "undeclared");
    const source = path.join(scope.cwd, "catalog");
    const pluginRoot = path.join(source, "alpha");
    await mkdir(pluginRoot, { recursive: true });
    await seedState(
      scope.userRoot,
      stateFor("user", source, {
        alpha: {
          ...optionsRecord(pluginRoot, true, { note: option({}) }),
          mcpServerConfigs: [
            { name: "tagged", config: { command: "srv", args: ["${user_config.extra}"] } },
          ],
        },
      }),
    );
    await seedSavedOptions(
      scope,
      { "alpha@catalog": { note: "old", extra: "one", other: "two" } },
      path.join(scope.cwd, "catalog"),
    );
    const optionVariables = createPluginOptionVariables(scope.deps);
    await optionVariables.applyUserScope();
    await seedSavedOptions(scope, saved, path.join(scope.cwd, "catalog"));
    const names = ["extra", "other"].map((key) => ownedName("user", "catalog", "alpha", key));

    // act
    await optionVariables.applyAgain();
    const afterCommand = names.map((name) => scope.env[name]);
    await optionVariables.applyUserScope();

    // assert
    assert.deepStrictEqual(afterCommand, ["one", undefined]);
    assert.deepStrictEqual(
      names.map((name) => scope.env[name]),
      [undefined, undefined],
    );
  });
}

test("UF-1 / D-PO1-06: the apply after a command sets every value of a record whose plugin root is outside its marketplace", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "home-path-uncontained");
  const source = path.join(scope.cwd, "catalog");
  await mkdir(source, { recursive: true });
  await seedState(
    scope.userRoot,
    stateFor("user", source, {
      alpha: {
        ...optionsRecord(path.join(scope.cwd, "elsewhere"), true, { team: option({}) }),
        mcpServerConfigs: [
          { name: "tagged", config: { command: "srv", args: ["${user_config.team}"] } },
        ],
      },
    }),
  );
  await seedSavedOptions(
    scope,
    { "alpha@catalog": { team: "~/tool" } },
    path.join(scope.cwd, "catalog"),
  );
  const optionVariables = createPluginOptionVariables(scope.deps);

  // act
  await optionVariables.applyAgain();

  // assert
  assert.strictEqual(scope.env[ownedName("user", "catalog", "alpha", "team")], "~/tool");
});

test("D-PG10-11: the apply after a command sets the new value of an option that its server can start with", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "usable-again");
  await seedPathServer(scope);
  await seedSavedOptions(
    scope,
    { "alpha@catalog": { team: "blue" } },
    path.join(scope.cwd, "catalog"),
  );
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyUserScope();
  await seedSavedOptions(
    scope,
    { "alpha@catalog": { team: "/opt/~/tool" } },
    path.join(scope.cwd, "catalog"),
  );

  // act
  await optionVariables.applyAgain();

  // assert
  assert.strictEqual(scope.env[ownedName("user", "catalog", "alpha", "team")], "/opt/~/tool");
});

test("D-PO1-05 / D-PO1-06: a value that is too long after its variable names are filled never enters the environment, and a command leaves the old one", async (t) => {
  // arrange
  const scope = await createOptionScope(t, "too-long");
  await seedPathServer(scope);
  await seedSavedOptions(
    scope,
    { "alpha@catalog": { note: "old", team: "blue" } },
    path.join(scope.cwd, "catalog"),
  );
  const optionVariables = createPluginOptionVariables(scope.deps);
  await optionVariables.applyUserScope();
  scope.env.PI_CM_WORD = "a word of thirty characters ok";
  await seedSavedOptions(
    scope,
    {
      "alpha@catalog": { note: "漢".repeat(50_000), team: "${PI_CM_WORD}".repeat(5000) },
    },
    path.join(scope.cwd, "catalog"),
  );
  const names = ["note", "team"].map((key) => ownedName("user", "catalog", "alpha", key));

  // act
  await optionVariables.applyAgain();
  const afterCommand = names.map((name) => scope.env[name]);
  await optionVariables.applyUserScope();

  // assert
  assert.deepStrictEqual(afterCommand, ["old", "blue"]);
  assert.deepStrictEqual(
    names.map((name) => scope.env[name]),
    [undefined, undefined],
  );
});

/**
 * `alpha`, whose server names `team`, and `beta` with one plain option. The
 * install record of `alpha` declares `team` with these fields.
 */
async function seedSecretServer(
  scope: OptionScope,
  team: Readonly<Record<string, unknown>>,
): Promise<void> {
  const source = path.join(scope.cwd, "catalog");
  const pluginRoot = path.join(source, "alpha");
  await mkdir(pluginRoot, { recursive: true });
  await seedState(
    scope.userRoot,
    stateFor("user", source, {
      alpha: {
        ...optionsRecord(pluginRoot, true, { team: option(team) }),
        mcpServerConfigs: [
          { name: "tagged", config: { command: "srv", env: { TEAM: "${user_config.team}" } } },
        ],
      },
      beta: optionsRecord("/plugins/beta", true, { team: option({}) }),
    }),
  );
}

for (const { label, apply } of [
  {
    label: "after a command",
    apply: (variables: PluginOptionVariables) => variables.applyAgain(),
  },
  {
    label: "for a load",
    apply: (variables: PluginOptionVariables, cwd: string) => variables.applyForLoad(cwd, false),
  },
]) {
  for (const { change, team, saved } of [
    {
      change: "that became sensitive",
      team: { sensitive: true },
      saved: { team: "dummy-value-7" },
    },
    {
      change: "that became sensitive and required and lost its saved value",
      team: { sensitive: true, required: true },
      saved: {},
    },
  ]) {
    test(`D-PO4-04: the apply ${label} deletes the variable of an option ${change} and leaves the other plugin's, although a server names the option`, async (t) => {
      // arrange
      const scope = await createOptionScope(t, "secret");
      await seedSecretServer(scope, {});
      await seedSavedOptions(
        scope,
        {
          "alpha@catalog": { team: "dummy-value-7" },
          "beta@catalog": { team: "blue" },
        },
        path.join(scope.cwd, "catalog"),
      );
      const variables = createPluginOptionVariables(scope.deps);
      await variables.applyForLoad(scope.cwd, false);
      const alpha = ownedName("user", "catalog", "alpha", "team");
      const beta = ownedName("user", "catalog", "beta", "team");
      const before = { ...scope.env };
      await seedSecretServer(scope, team);
      await seedSavedOptions(
        scope,
        { "alpha@catalog": saved, "beta@catalog": { team: "blue" } },
        path.join(scope.cwd, "catalog"),
      );

      // act
      await apply(variables, scope.cwd);

      // assert
      assert.deepStrictEqual(before, {
        [alpha]: "dummy-value-7",
        [beta]: "blue",
        PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${alpha},user:${beta}`,
      });
      assert.deepStrictEqual(scope.env, {
        [beta]: "blue",
        PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${beta}`,
      });
    });
  }

  test(`D-PO4-04: the apply ${label} deletes the variable of an option whose value moved to the secrets file`, async (t) => {
    // arrange
    const scope = await createOptionScope(t, "secret-moved");
    await seedSecretServer(scope, { default: "public" });
    await seedSavedOptions(
      scope,
      { "alpha@catalog": { team: "dummy-value-7" } },
      path.join(scope.cwd, "catalog"),
    );
    const variables = createPluginOptionVariables(scope.deps);
    await variables.applyForLoad(scope.cwd, false);
    const alpha = ownedName("user", "catalog", "alpha", "team");
    const beta = ownedName("user", "catalog", "beta", "team");
    const before = { ...scope.env };
    await seedSavedOptions(scope, {}, path.join(scope.cwd, "catalog"));
    await seedSecrets(
      scope,
      { "alpha@catalog": { team: "dummy-value-7" } },
      path.join(scope.cwd, "catalog"),
    );

    // act
    await apply(variables, scope.cwd);

    // assert
    assert.deepStrictEqual(before, {
      [alpha]: "dummy-value-7",
      [beta]: "",
      PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${alpha},user:${beta}`,
    });
    assert.deepStrictEqual(scope.env, {
      [beta]: "",
      PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${beta}`,
    });
  });

  test(`D-PO4-04: the apply ${label} sets the variable of a sensitive option to its declared default`, async (t) => {
    // arrange
    const scope = await createOptionScope(t, "secret-default");
    await seedSecretServer(scope, { sensitive: true, default: "public" });
    const alpha = ownedName("user", "catalog", "alpha", "team");
    const beta = ownedName("user", "catalog", "beta", "team");

    // act
    await apply(createPluginOptionVariables(scope.deps), scope.cwd);

    // assert
    assert.deepStrictEqual(scope.env, {
      [alpha]: "public",
      [beta]: "",
      PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${alpha},user:${beta}`,
    });
  });
}

for (const { file, seed } of [
  {
    file: "claude-plugins.json",
    seed: (scope: OptionScope) =>
      seedSavedOptions(
        scope,
        { "alpha@catalog": { team: "dummy-value-7" } },
        path.join(scope.cwd, "catalog"),
      ),
  },
  {
    file: "the secrets file",
    seed: (scope: OptionScope) =>
      seedSecrets(
        scope,
        { "alpha@catalog": { team: "dummy-value-7" } },
        path.join(scope.cwd, "catalog"),
      ),
  },
]) {
  test(`D-PO4-04: a load sets no variable for a sensitive option with a value in ${file}`, async (t) => {
    // arrange
    const scope = await createOptionScope(t, "secret-file");
    await seedSecretServer(scope, { sensitive: true, default: "public" });
    await seed(scope);
    const beta = ownedName("user", "catalog", "beta", "team");

    // act
    await createPluginOptionVariables(scope.deps).applyForLoad(scope.cwd, false);

    // assert
    assert.deepStrictEqual(scope.env, {
      [beta]: "",
      PI_CLAUDE_MARKETPLACE_OPTIONS: `user:${beta}`,
    });
  });
}
