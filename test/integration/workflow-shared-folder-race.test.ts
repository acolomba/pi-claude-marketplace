// test/integration/workflow-shared-folder-race.test.ts
//
// Multi-process cases (ITSCOPE-01) for a workflow folder that two scopes share
// (D-SI-02). Two processes run workflow-shared-folder-race-child.ts in the home
// folder. The project process has PI_CODING_AGENT_DIR set, so it sees two
// separate workflow folders. The user process has it unset, so its folder is
// the project's. No lock covers both scopes. No scenario can start a command in
// two Pi processes at the same moment, so none can make their writes meet.
// `features/workflow/shared-folder-ownership.feature` runs one command at a
// time.

import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { pathSource } from "../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { pathExists } from "../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { allowlistedEnvironment } from "../platform/process-environment.ts";

import type { ExtensionState } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Scope } from "../../extensions/pi-claude-marketplace/shared/types.ts";
import type { ChildAnswer, StartMessage } from "./workflow-shared-folder-race-child.ts";
import type { ChildProcess } from "node:child_process";
import type { TestContext } from "node:test";

type Command = StartMessage["op"];
type Processes = Readonly<Record<Scope, ChildProcess>>;
type Answers = Readonly<Record<Scope, ChildAnswer>>;

/** One round, in a home that holds only the marketplace of each scope. */
interface Round {
  /** Runs one command and resolves with its answer. */
  readonly run: (scope: Scope, op: Command) => Promise<ChildAnswer>;
  /** Runs one command in each process at the same time. */
  readonly race: (commands: Readonly<Record<Scope, Command>>) => Promise<Answers>;
  /** Fails unless the commands that gave `answers` left exactly `expected`. */
  readonly assertRemains: (
    expected: Remains,
    answers: Readonly<Record<string, ChildAnswer>>,
  ) => Promise<void>;
}

/** What the two commands of a round left on disk. */
interface Remains {
  /** The scopes whose installation record holds the plugin. */
  readonly recorded: readonly Scope[];
  /** The bytes of each file in the saved workflow folder. */
  readonly saved: Readonly<Record<string, string>>;
  readonly staged: readonly string[];
}

const CHILD_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "workflow-shared-folder-race-child.ts",
);

const ROUNDS = 40;
// Far longer than a command takes on a loaded machine. It only ends a hang.
const CHILD_TIMEOUT_MS = 60_000;
const DELAY_STEP_MS = 2;

const SCOPES: readonly Scope[] = ["project", "user"];
const EXTENSION_ROOTS: Readonly<Record<Scope, string>> = {
  project: ".pi/pi-claude-marketplace",
  user: ".pi/agent/pi-claude-marketplace",
};
const STAGING_FOLDERS: readonly string[] = [
  ".pi/pi-claude-marketplace/workflows-staging",
  ".pi/workflows/.pi-claude-marketplace-staging",
];

const NOTHING_INSTALLED: Remains = { recorded: [], saved: {}, staged: [] };

// Each scope's marketplace offers the same plugin and workflow name with its
// own script, so the bytes of the saved file name the scope that placed it.
function workflowScript(scope: Scope): string {
  return `export const meta = { name: "hello", description: "From the ${scope} scope" };\n`;
}

/** What is left when `scope` alone has the plugin installed. */
function ownedBy(scope: Scope): Remains {
  const envelope = {
    name: "demo:hello",
    description: `From the ${scope} scope`,
    script: workflowScript(scope),
  };
  const bytes = `${JSON.stringify(envelope, null, 2)}\n`;
  return { recorded: [scope], saved: { "demo:hello.json": bytes }, staged: [] };
}

async function seedMarketplace(home: string, scope: Scope): Promise<void> {
  const marketplaceRoot = path.join(home, `${scope}-marketplace`);
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const workflows = path.join(marketplaceRoot, "plugins", "demo", "workflows");
  const catalog = JSON.stringify({
    name: "mp",
    owner: { name: "fixtures" },
    plugins: [{ name: "demo", source: "./plugins/demo", version: "1.0.0" }],
  });
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await mkdir(workflows, { recursive: true });
  await writeFile(manifestPath, catalog);
  await writeFile(path.join(workflows, "hello.js"), workflowScript(scope));

  const extensionRoot = path.join(home, EXTENSION_ROOTS[scope]);
  await mkdir(extensionRoot, { recursive: true });
  await saveState(extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope,
        source: pathSource(`./${scope}-marketplace`),
        addedFromCwd: home,
        manifestPath,
        marketplaceRoot,
        lastSuccessfulManifest: catalog,
        plugins: {},
      },
    },
  });
}

// A fork inherits the --import of scripts/isolated-pi-home.mjs, which replaces
// HOME and PI_CODING_AGENT_DIR with a new temporary root unless PI_CM_TEST_HOME
// is set, so the child gets that variable to keep what this test sets. TMPDIR
// is for the child's own check that its home is a temporary one.
// NODE_V8_COVERAGE lets a coverage run collect the child's coverage.
function startProcess(home: string, scope: Scope): ChildProcess {
  return fork(CHILD_PATH, [], {
    cwd: home,
    env: allowlistedEnvironment(["PI_CM_TEST_HOME", "TMPDIR", "NODE_V8_COVERAGE"], {
      HOME: home,
      ...(scope === "project" && { PI_CODING_AGENT_DIR: path.join(home, ".pi", "agent") }),
    }),
    stdio: ["ignore", "ignore", "inherit", "ipc"],
  });
}

/** Resolves with the next message of `child`; `waitingFor` names it in an error. */
async function nextMessage(child: ChildProcess, waitingFor: string): Promise<unknown> {
  const answered = new AbortController();
  const signal = AbortSignal.any([answered.signal, AbortSignal.timeout(CHILD_TIMEOUT_MS)]);
  const exited = once(child, "exit", { signal }).then(([code, killedBy]) => {
    throw new Error(`the process exited with ${String(code ?? killedBy)}`);
  });
  try {
    const [message] = (await Promise.race([once(child, "message", { signal }), exited])) as [
      unknown,
    ];
    return message;
  } catch (error: unknown) {
    throw new Error(`no answer from ${waitingFor}`, { cause: error });
  } finally {
    answered.abort();
  }
}

async function stopProcess(child: ChildProcess): Promise<void> {
  if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  const exited = once(child, "exit");
  const timer = setTimeout(() => child.kill("SIGKILL"), CHILD_TIMEOUT_MS);
  if (child.connected) {
    child.disconnect();
  }

  await exited;
  clearTimeout(timer);
}

async function listFolder(folder: string): Promise<readonly string[]> {
  return (await pathExists(folder)) ? await readdir(folder) : [];
}

async function holdsPlugin(home: string, scope: Scope): Promise<boolean> {
  const stateFile = path.join(home, EXTENSION_ROOTS[scope], "state.json");
  const state = JSON.parse(await readFile(stateFile, "utf8")) as ExtensionState;
  return state.marketplaces.mp!.plugins.demo !== undefined;
}

async function remainsOf(home: string): Promise<Remains> {
  const savedFolder = path.join(home, ".pi", "workflows", "saved");
  const names = await listFolder(savedFolder);
  const files = names.map(
    async (name) => [name, await readFile(path.join(savedFolder, name), "utf8")] as const,
  );
  const holders = await Promise.all(SCOPES.map((scope) => holdsPlugin(home, scope)));
  const staged = await Promise.all(
    STAGING_FOLDERS.map((folder) => listFolder(path.join(home, folder))),
  );
  return {
    recorded: SCOPES.filter((_scope, index) => holders[index]),
    saved: Object.fromEntries(await Promise.all(files)),
    staged: staged.flat(),
  };
}

async function emptyAndSeed(home: string): Promise<void> {
  const entries = await readdir(home);
  await Promise.all(entries.map((name) => rm(path.join(home, name), { recursive: true })));
  await Promise.all(SCOPES.map((scope) => seedMarketplace(home, scope)));
}

function openRound(
  home: string,
  processes: Processes,
  round: number,
  startDelays: Readonly<Record<Scope, number>>,
): Round {
  const run = async (scope: Scope, op: Command): Promise<ChildAnswer> => {
    const child = processes[scope];
    const answer = nextMessage(child, `the ${scope} ${op} of round ${round}`);
    const start: StartMessage = { op, scope, plugin: "demo", marketplace: "mp", cwd: home };
    child.send(start);
    return (await answer) as ChildAnswer;
  };

  const runDelayed = async (scope: Scope, op: Command): Promise<ChildAnswer> => {
    await delay(startDelays[scope]);
    return run(scope, op);
  };

  return {
    run,
    race: async (commands) => {
      const [project, user] = await Promise.all([
        runDelayed("project", commands.project),
        runDelayed("user", commands.user),
      ]);
      return { project, user };
    },
    assertRemains: async (expected, answers) => {
      const remains = await remainsOf(home);
      const evidence = JSON.stringify({ round, answers, remains, expected }, null, 2);
      assert.deepStrictEqual(remains, expected, evidence);
    },
  };
}

/**
 * Plays the rounds of the case `t` with the same two processes. They stay for
 * the whole case, as Pi does between two commands, because the start of a
 * process takes far longer than a round.
 *
 * `play` resolves with the scope whose command starts a little later in the
 * next race. If that is the scope that came first, the races stay close to the
 * moment where the order turns, on a fast and on a slow machine.
 */
async function playRounds(t: TestContext, play: (round: Round) => Promise<Scope>): Promise<void> {
  const home = await realpath(await mkdtemp(path.join(tmpdir(), "pi-cm-workflow-race-")));
  t.after(() => rm(home, { recursive: true, force: true }));
  const processes = { project: startProcess(home, "project"), user: startProcess(home, "user") };
  try {
    await Promise.all(
      SCOPES.map((scope) => nextMessage(processes[scope], `the start of the ${scope} process`)),
    );
    let userDelay = 0;
    for (let round = 1; round <= ROUNDS; round += 1) {
      await emptyAndSeed(home);
      const startDelays = { project: Math.max(-userDelay, 0), user: Math.max(userDelay, 0) };
      const later = await play(openRound(home, processes, round, startDelays));
      userDelay += later === "user" ? DELAY_STEP_MS : -DELAY_STEP_MS;
    }
  } finally {
    await Promise.all(SCOPES.map((scope) => stopProcess(processes[scope])));
  }
}

test("D-SI-02 WISO-02 two placers of one workflow name leave exactly one owner", async (t) => {
  await playRounds(t, async ({ race, assertRemains }) => {
    // act
    const answers = await race({ project: "install", user: "install" });

    // assert
    const [owner, refused] = answers.user.ok
      ? (["user", "project"] as const)
      : (["project", "user"] as const);
    await assertRemains(ownedBy(owner), answers);
    assert.match(answers[owner].message, /\(installed\)/);
    assert.match(answers[refused].message, /\(failed\) \{workflow name taken\}/);
    return owner;
  });
});

test("D-SI-02 WISO-04 a user install racing a project uninstall keeps user bytes under a user claim", async (t) => {
  await playRounds(t, async ({ run, race, assertRemains }) => {
    // arrange
    const installed = await run("project", "install");
    await assertRemains(ownedBy("project"), { installed });

    // act
    const answers = await race({ project: "uninstall", user: "install" });

    // assert
    const [expected, userRow, cameFirst] = answers.user.ok
      ? ([ownedBy("user"), /\(installed\)/, "project"] as const)
      : ([NOTHING_INSTALLED, /\(failed\) \{workflow name taken\}/, "user"] as const);
    await assertRemains(expected, answers);
    assert.match(answers.project.message, /\(uninstalled\)/);
    assert.match(answers.user.message, userRow);
    return cameFirst;
  });
});

test("D-SI-02 WISO-04 an uninstall of a disabled project record never removes the user's racing placement", async (t) => {
  await playRounds(t, async ({ run, race, assertRemains }) => {
    // arrange
    const installed = await run("project", "install");
    const disabled = await run("project", "disable");
    await assertRemains({ ...NOTHING_INSTALLED, recorded: ["project"] }, { installed, disabled });

    // act
    const answers = await race({ project: "uninstall", user: "install" });

    // assert
    await assertRemains(ownedBy("user"), answers);
    assert.match(answers.project.message, /\(uninstalled\)/);
    assert.match(answers.user.message, /\(installed\)/);
    // Both orders leave the same files, so nothing shows which one ran. The
    // uninstall starts later each time, until it runs after the placement.
    return "project";
  });
});
