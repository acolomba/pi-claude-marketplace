import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { mock, verify, when } from "strong-mock";

import { SessionOutput } from "../../../extensions/pi-claude-marketplace/bridges/hooks/session-output.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type {
  ExtensionAPI,
  InputEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const INPUT = { type: "input", source: "rpc", text: "Do checks." } satisfies InputEvent;
const HEADLESS = { mode: "rpc", isIdle: () => true } as const;
const DISCOVERY = { type: "resources_discover", reason: "startup", cwd: "/project" } as const;
const PRINT = { ...HEADLESS, mode: "print" } as const;

for (const flag of ["-p", "--print"]) {
  test(`waits for the hook's answer during startup for ${flag} with no prompt`, async () => {
    // arrange
    const output = new SessionOutput();
    const steps: string[] = [];
    const pi = {
      sendUserMessage(text: string) {
        steps.push(text);
      },
    };
    output.record(
      { source: "startup" },
      [{ kind: "noop", initialUserMessage: "Read notes." }],
      undefined,
    );

    // act
    const pending = output.beforeInput(DISCOVERY, PRINT, pi, [flag]).then(() => {
      steps.push("ready");
    });
    output.started();
    await setImmediate();
    steps.push("answer");
    output.settled();
    await pending;
    await output.beforeInput(INPUT, PRINT, pi);

    // assert
    assert.deepStrictEqual(steps, ["Read notes.", "answer", "ready"]);
  });
}

test("leaves ordinary loads, reloads, and launches with a prompt or file idle", async () => {
  // arrange
  const output = new SessionOutput();
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "pi" });
  output.record(
    { source: "startup" },
    [{ kind: "noop", initialUserMessage: "Read notes." }],
    undefined,
  );

  // act
  await output.beforeInput(DISCOVERY, PRINT, pi);
  await output.beforeInput(DISCOVERY, { ...PRINT, mode: "json" }, pi, ["--mode", "json"]);
  await output.beforeInput(DISCOVERY, HEADLESS, pi, ["-p"]);
  await output.beforeInput(DISCOVERY, { ...PRINT, mode: "tui" }, pi, ["-p"]);
  await output.beforeInput({ ...DISCOVERY, reason: "reload" }, PRINT, pi, ["-p"]);
  await output.beforeInput(DISCOVERY, PRINT, pi, ["-p", "User prompt"]);
  const file = output.beforeInput(DISCOVERY, PRINT, pi, ["-p", "@notes.md"]);

  // assert
  await assert.doesNotReject(file);
  verify(pi);
});

for (const source of ["startup", "resume", "fork"] as const) {
  test(`sets the session name on ${source} and sends the first hook message once`, async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const output = new SessionOutput();
    const pi = mock<ExtensionAPI>({ exactParams: true, name: "pi" });
    when(() => {
      pi.setSessionName("Notes");
    }).thenReturn(undefined);
    when(() => {
      pi.sendUserMessage("Read notes.");
    }).thenReturn(undefined);
    const completed: string[] = [];

    // act
    output.record(
      { source },
      [
        { kind: "noop" },
        { kind: "noop", sessionTitle: "Notes", initialUserMessage: "Read notes." },
      ],
      pi,
    );
    await output.beforeInput({ ...INPUT, source: "extension" }, HEADLESS, pi);
    await output.beforeInput(INPUT, { ...HEADLESS, mode: "tui" }, pi);
    await output.beforeInput(INPUT, { ...HEADLESS, isIdle: () => false }, pi);
    const first = output.beforeInput(INPUT, HEADLESS, pi).then(() => {
      completed.push("user");
    });
    output.started();
    t.mock.timers.tick(60_000);
    await Promise.resolve();
    completed.push("hook");
    output.settled();
    await first;
    await output.beforeInput(INPUT, HEADLESS, pi);

    // assert
    assert.deepStrictEqual(completed, ["hook", "user"]);
    verify(pi);
  });
}

for (const event of [
  { source: "startup", newPluginsOnly: new Set(["demo"]) },
  { source: "clear" },
  { source: "compact" },
] as const) {
  test(`ignores a title and a first message on a later ${event.source} dispatch`, async () => {
    // arrange
    const output = new SessionOutput();
    const pi = mock<ExtensionAPI>({ exactParams: true, name: "pi" });

    // act
    output.record(
      event,
      [{ kind: "noop", sessionTitle: "Ignored", initialUserMessage: "Skip me." }],
      pi,
    );
    const submitted = output.beforeInput(INPUT, HEADLESS, pi);

    // assert
    await assert.doesNotReject(submitted);
    verify(pi);
  });
}

test("releases the user prompt when Pi handles the hook input without a turn", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const output = new SessionOutput();
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "pi" });
  when(() => {
    pi.sendUserMessage("Read notes.");
  }).thenReturn(undefined);
  output.record({ source: "startup" }, [{ kind: "noop", initialUserMessage: "Read notes." }], pi);

  // act
  const first = output.beforeInput(INPUT, HEADLESS, pi);
  t.mock.timers.tick(10_000);

  // assert
  await assert.doesNotReject(first);
  verify(pi);
});

for (const starts of [true, false]) {
  test(`keeps the user waiting through slow preflight when the hook turn ${starts ? "starts" : "fails"}`, async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const output = new SessionOutput();
    let idle = true;
    const ctx = { ...HEADLESS, isIdle: () => idle };
    const pi = {
      sendUserMessage: () => {
        idle = false;
      },
    };
    output.record(
      { source: "startup" },
      [{ kind: "noop", initialUserMessage: "Read notes." }],
      undefined,
    );

    // act
    let released = false;
    const pending = output.beforeInput(INPUT, ctx, pi).then(() => {
      released = true;
    });
    t.mock.timers.tick(10_000);
    await setImmediate();
    const resumedWhileBusy = released;
    if (starts) {
      output.started();
      output.settled();
    }

    idle = true;
    t.mock.timers.tick(10_000);
    await pending;

    // assert
    assert.strictEqual(resumedWhileBusy, false);
    assert.strictEqual(released, true);
  });
}

async function writeResources(scopeRoot: string, name: string) {
  const skill = join(scopeRoot, "skills", name);
  const prompts = join(scopeRoot, "prompts");
  await mkdir(skill, { recursive: true });
  await mkdir(prompts, { recursive: true });
  const skillPath = join(skill, "SKILL.md");
  const promptPath = join(prompts, name + ".md");
  await writeFile(skillPath, `---\nname: ${name}\ndescription: Example.\n---\nRead notes.`);
  await writeFile(promptPath, "Read notes.");
  return { skillPath, promptPath };
}

test("refreshes only enabled files in each scope after a reload request", async (t) => {
  // arrange
  const output = new SessionOutput();
  const { agentDir, cwd } = await createHermeticEnvironment(t, "session-resources-");
  const user = { scopeRoot: agentDir };
  const project = { scopeRoot: join(cwd, ".pi"), cwd };
  await writeResources(agentDir, "private");
  await writeResources(project.scopeRoot, "excluded");
  const userSettings = { skills: ["!skills/private"], prompts: ["!prompts/private.md"] };
  const settings = { skills: ["-skills/excluded"], prompts: ["-prompts/excluded.md"] };
  const pi = { getSettings: () => settings };
  await writeFile(join(agentDir, "settings.json"), JSON.stringify(userSettings));
  await writeFile(join(project.scopeRoot, "settings.json"), JSON.stringify(settings));
  const personal = await writeResources(agentDir, "new-user");
  const local = await writeResources(project.scopeRoot, "new-project");
  output.record(
    { source: "startup" },
    [
      { kind: "noop", reloadSkills: true },
      { kind: "noop", reloadSkills: false },
    ],
    undefined,
  );

  // act
  const paths = await output.discover(pi, user, project);
  const later = await output.discover(pi, user, project);

  // assert
  assert.deepStrictEqual(paths, {
    skillPaths: [local.skillPath, personal.skillPath],
    promptPaths: [local.promptPath, personal.promptPath],
  });
  assert.deepStrictEqual(later, { skillPaths: [], promptPaths: [] });
});

test("respects a positive selection for a native folder listed in settings", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "session-native-");
  const project = { cwd, scopeRoot: join(cwd, ".pi") };
  await writeResources(join(cwd, ".agents"), "external");
  const enabled = await writeResources(agentDir, "new");
  await writeResources(agentDir, "old");
  const settings = { skills: ["skills", "skills/n*"], prompts: ["prompts", "prompts/n*"] };
  await writeFile(join(agentDir, "settings.json"), JSON.stringify(settings));
  const output = new SessionOutput();
  output.record({ source: "startup" }, [{ kind: "noop", reloadSkills: true }], undefined);

  // act
  const paths = await output.discover(
    { getSettings: () => settings },
    { scopeRoot: agentDir },
    project,
  );

  // assert
  assert.deepStrictEqual(paths, {
    skillPaths: [enabled.skillPath],
    promptPaths: [enabled.promptPath],
  });
});

test("omits an untrusted project and forgets pending output when the session closes", async (t) => {
  // arrange
  const output = new SessionOutput();
  const { agentDir, cwd } = await createHermeticEnvironment(t, "session-user-");
  const user = { scopeRoot: agentDir };
  const own = await writeResources(agentDir, "mine");
  await writeResources(join(cwd, ".pi"), "excluded");
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "pi" });
  when(() => pi.getSettings()).thenReturn({});
  output.record(
    { source: "startup" },
    [{ kind: "noop", reloadSkills: true, initialUserMessage: "Read notes." }],
    pi,
  );

  // act
  const paths = await output.discover(pi, user);
  output.record({ source: "startup" }, [{ kind: "noop", reloadSkills: true }], pi);
  output.close();
  await output.beforeInput(INPUT, HEADLESS, pi);

  // assert
  assert.deepStrictEqual(paths, { skillPaths: [own.skillPath], promptPaths: [own.promptPath] });
  assert.deepStrictEqual(await output.discover(pi, user), { skillPaths: [], promptPaths: [] });
  verify(pi);
});

for (const [flag, disabled] of [
  ["--no-skills", "skillPaths"],
  ["-ns", "skillPaths"],
  ["--no-prompt-templates", "promptPaths"],
  ["-np", "promptPaths"],
] as const) {
  test(`keeps the native resources disabled by ${flag} out of the refresh`, async (t) => {
    // arrange
    const { agentDir } = await createHermeticEnvironment(t, "session-disabled-");
    const { skillPath, promptPath } = await writeResources(agentDir, "new");
    const output = new SessionOutput();
    output.record({ source: "startup" }, [{ kind: "noop", reloadSkills: true }], undefined);

    // act
    const paths = await output.discover(
      { getSettings: () => ({}) },
      { scopeRoot: agentDir },
      undefined,
      [flag],
    );

    // assert
    assert.deepStrictEqual(paths, {
      skillPaths: [skillPath],
      promptPaths: [promptPath],
      [disabled]: [],
    });
  });
}

test("skips the refresh when Pi's filters differ from the file or the file is unreadable", async (t) => {
  // arrange
  const { agentDir } = await createHermeticEnvironment(t, "session-filters-");
  const user = { scopeRoot: agentDir };
  await writeResources(agentDir, "new");
  const pi = { getSettings: () => ({ skills: ["!**"], prompts: ["!**"] }) };
  const output = new SessionOutput();
  output.record({ source: "startup" }, [{ kind: "noop", reloadSkills: true }], undefined);

  // act
  const changed = await output.discover(pi, user);
  await writeFile(join(agentDir, "settings.json"), "{");
  output.record({ source: "startup" }, [{ kind: "noop", reloadSkills: true }], undefined);
  const malformed = await output.discover(pi, user);

  // assert
  assert.deepStrictEqual(changed, { skillPaths: [], promptPaths: [] });
  assert.deepStrictEqual(malformed, { skillPaths: [], promptPaths: [] });
});
