import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { resolveSkillHooks } from "../../extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts";

import type { HooksResolution } from "../../extensions/pi-claude-marketplace/domain/hooks-resolution.ts";

const readers = { readFileText: (file: string) => readFile(file, "utf8") };
const command = { type: "command", command: "check", if: "Bash(git *)" };
const groups = [{ hooks: [command] }];
const unsupported = { PreSkillShellCommand: groups };

async function guardSkill(t: TestContext, hooks: unknown) {
  const pluginRoot = await mkdtemp(path.join(os.tmpdir(), "skill-hooks-"));
  t.after(() => rm(pluginRoot, { recursive: true, force: true }));
  const guard = path.join(pluginRoot, "skills", "guard");
  await mkdir(guard, { recursive: true });
  await writeFile(path.join(guard, "SKILL.md"), `\uFEFF---\n${JSON.stringify({ hooks })}\n---\n`);
  const resolution: HooksResolution = { supported: ["skills"], unsupported: [], notes: [] };
  return {
    prefix: "demo",
    pluginRoot,
    resolution: Object.assign(resolution, {
      componentPaths: { skills: ["skills"], commands: [], agents: [], workflows: [] },
    }),
  };
}

async function addSkill(pluginRoot: string, dir: string, frontmatter: string, hooks: unknown) {
  const folder = path.join(pluginRoot, dir);
  await mkdir(folder, { recursive: true });
  await writeFile(
    path.join(folder, "SKILL.md"),
    `---\n${frontmatter}hooks: ${JSON.stringify(hooks)}\n---\n`,
  );
}

function modelSwitchHooks(matcher: string) {
  return { PostModelSwitch: [{ matcher, hooks: [command] }] };
}

test("collects only the distinct HTTP hosts of eligible skills and preserves plugin hooks", async (t) => {
  // arrange
  const plugin = await guardSkill(t, {
    PreToolUse: [{ hooks: [{ type: "http", url: "https://localhost:8443/private" }] }],
    SessionStart: [{ hooks: [{ type: "http", url: "http://localhost:9999/" }] }],
  });
  plugin.resolution.hooksValue = { Stop: groups };
  plugin.resolution.componentPaths.skills.unshift("more");
  for (const [dir, url, context] of [
    ["more/guard", "http://localhost:9998/", ""],
    ["skills/broken", "http://[broken/", ""],
    ["skills/fork", "http://localhost:9997/", "context: fork\n"],
    ["skills/other", "https://LOCALHOST:8443/?secret", ""],
    ["skills/third", "http://localhost:9001/", ""],
  ] as const) {
    const folder = path.join(plugin.pluginRoot, dir);
    await mkdir(folder, { recursive: true });
    await writeFile(
      path.join(folder, "SKILL.md"),
      `---\n${context}hooks:\n  Stop:\n    - hooks: [{type: http, url: '${url}'}]\n---\n`,
    );
  }

  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, {
    ...before,
    skillHttpHookHosts: ["localhost:8443", "localhost:9001"],
  });
});

test("counts a skill check and its dropped sibling once across duplicate paths", async (t) => {
  // arrange
  const plugin = await guardSkill(t, {
    PreToolUse: [
      {
        matcher: "Bash",
        hooks: [{ type: "agent", prompt: "Check the call." }, { type: "future_type" }],
      },
    ],
  });
  plugin.resolution.componentPaths.skills.push("skills");
  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, {
    ...before,
    agentHookFlags: { skillAgentHook: true },
    unsupported: ["hooks"],
    droppedHooks: [
      { kind: "handler", event: "PreToolUse", matcher: "Bash", handlerType: "future_type" },
    ],
  });
});

test("excluded and mismatched skill checks leave the plugin requirement intact", async (t) => {
  // arrange
  const checks = [{ hooks: [{ type: "agent", prompt: "Check the call." }] }];
  const plugin = await guardSkill(t, {
    SessionStart: checks,
    SubagentStart: checks,
    SubagentStop: checks,
    Notification: checks,
    SessionEnd: checks,
    Stop: [{ hooks: [{ type: "http", url: "http://localhost:8080/check" }] }],
  });
  plugin.resolution.agentHookFlags = { agentHook: true };
  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, {
    ...before,
    skillHttpHookHosts: ["localhost:8080"],
    hookTypeMismatches: [{ event: "SessionEnd", matcher: "", handlerType: "agent" }],
  });
});

test("D-RG14-04: records the MCP tool hook of a skill beside the fact of the plugin", async (t) => {
  // arrange
  const plugin = await guardSkill(t, {
    PreToolUse: [{ matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "echo" }] }],
  });
  plugin.resolution.mcpToolHookFlags = { mcpToolHook: true };
  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, {
    ...before,
    mcpToolHookFlags: { mcpToolHook: true, skillMcpToolHook: true },
  });
});

test("D-RG14-04: a dropped or skipped MCP tool hook of a skill records no fact", async (t) => {
  // arrange
  const checks = [{ hooks: [{ type: "mcp_tool", server: "guard", tool: "echo" }] }];
  const plugin = await guardSkill(t, { PreSkillShellCommand: checks, SessionStart: checks });
  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, {
    ...before,
    unsupported: ["hooks"],
    droppedHooks: [{ kind: "event", event: "PreSkillShellCommand" }],
  });
});

test("admits a skill prompt while omitting skipped events and reporting a mismatch", async (t) => {
  // arrange
  const prompt = { type: "prompt", prompt: "Check $ARGUMENTS" };
  const plugin = await guardSkill(t, {
    PreToolUse: [{ matcher: "Bash", hooks: [prompt] }],
    SessionStart: [{ hooks: [prompt] }],
    Notification: [{ hooks: [prompt] }],
    SubagentStart: [{ hooks: [prompt] }],
    SubagentStop: [{ hooks: [prompt] }],
    PreCompact: [{ hooks: [prompt] }],
  });
  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, {
    ...before,
    hookTypeMismatches: [{ event: "PreCompact", matcher: "", handlerType: "prompt" }],
  });
});

test("records an event that Claude Code runs from a skill and pi cannot run", async (t) => {
  // arrange
  const plugin = await guardSkill(t, unsupported);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution.unsupported, ["hooks"]);
  assert.deepStrictEqual(plugin.resolution.supported, ["skills"]);
  assert.deepStrictEqual(plugin.resolution.droppedHooks, [
    { kind: "event", event: "PreSkillShellCommand" },
  ]);
});

test("only the inline skill contributes a dropped event when another skill forks", async (t) => {
  // arrange
  const plugin = await guardSkill(t, unsupported);
  const fork = path.join(plugin.pluginRoot, "skills", "fork");
  await mkdir(fork);
  await writeFile(
    path.join(fork, "SKILL.md"),
    `---\ncontext: fork\nhooks: ${JSON.stringify(unsupported)}\n---\n`,
  );

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution.unsupported, ["hooks"]);
  assert.deepStrictEqual(plugin.resolution.droppedHooks, [
    { kind: "event", event: "PreSkillShellCommand" },
  ]);
});

test("keeps plugin drops and appends the skill's unsupported handler and invalid matcher", async (t) => {
  // arrange
  const plugin = await guardSkill(t, {
    PreToolUse: [{ hooks: [{ type: "future_type" }] }, { matcher: "[", hooks: [command] }],
  });
  plugin.resolution.unsupported.push("hooks");
  plugin.resolution.droppedHooks = [{ kind: "event", event: "PermissionRequest" }];

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution.unsupported, ["hooks"]);
  assert.deepStrictEqual(plugin.resolution.droppedHooks, [
    { kind: "event", event: "PermissionRequest" },
    { kind: "handler", event: "PreToolUse", matcher: "", handlerType: "future_type" },
    { kind: "group", event: "PreToolUse", matcher: "[", cond: "regex" },
  ]);
});

test("appends type mismatches across skills without requiring partial installation", async (t) => {
  // arrange
  const plugin = await guardSkill(t, {
    PreCompact: [{ hooks: [{ type: "prompt", prompt: "check" }] }],
  });
  const second = path.join(plugin.pluginRoot, "skills", "second");
  await mkdir(second);
  await writeFile(
    path.join(second, "SKILL.md"),
    "---\nhooks:\n  SessionEnd:\n    - hooks: [{type: prompt, prompt: check}]\n---\n",
  );

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution.unsupported, []);
  assert.deepStrictEqual(plugin.resolution.hookTypeMismatches, [
    { event: "PreCompact", matcher: "", handlerType: "prompt" },
    { event: "SessionEnd", matcher: "", handlerType: "prompt" },
  ]);
});

test("HEVT-02: appends the matcher mismatches of the skills to those of the plugin", async (t) => {
  // arrange
  const plugin = await guardSkill(t, {
    PreModelSwitch: [{ matcher: "sonnet", hooks: [command] }],
    PostModelSwitch: [
      { matcher: "opus", hooks: [command, command] },
      { matcher: "claude-opus-4-6", hooks: [command] },
      { hooks: [command] },
    ],
    Notification: [{ matcher: "permission_prompt", hooks: [command] }],
  });
  await addSkill(plugin.pluginRoot, "skills/second", "", modelSwitchHooks("claude-(opus"));
  plugin.resolution.hookMatcherMismatches = [{ event: "Notification", matcher: "auth_success" }];
  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, {
    ...before,
    hookMatcherMismatches: [
      { event: "Notification", matcher: "auth_success" },
      { event: "PreModelSwitch", matcher: "sonnet" },
      { event: "PostModelSwitch", matcher: "opus" },
      { event: "PostModelSwitch", matcher: "opus" },
      { event: "PostModelSwitch", matcher: "claude-(opus" },
    ],
  });
});

test("D-RG3-02: the regular expressions of all skills share one time limit", async (t) => {
  // arrange
  const plugin = await guardSkill(t, modelSwitchHooks("(.*.*)*X"));
  await addSkill(plugin.pluginRoot, "skills/later", "", modelSwitchHooks("gpt-5.*"));
  await addSkill(plugin.pluginRoot, "skills/listed", "", modelSwitchHooks("opus"));

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution.hookMatcherMismatches, [
    { event: "PostModelSwitch", matcher: "opus" },
  ]);
});

test("HMAT-02: records a command hook on Agent of one skill beside the flag of the plugin", async (t) => {
  // arrange
  const plugin = await guardSkill(t, { PreToolUse: [{ matcher: "Agent", hooks: [command] }] });
  await addSkill(plugin.pluginRoot, "skills/second", "", { PreToolUse: groups });
  plugin.resolution.agentHookFlags = { agentHook: true };
  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, {
    ...before,
    agentHookFlags: { agentHook: true, skillAgentHook: true },
  });
});

for (const { title, dir, frontmatter, hooks } of [
  { title: "forks", dir: "skills/fork", frontmatter: "context: fork\n", hooks: {} },
  { title: "a conventional skill shadows", dir: "more/guard", frontmatter: "", hooks: {} },
  {
    title: "has a hooks map that the parser refuses",
    dir: "skills/refused",
    frontmatter: "",
    hooks: { Stop: [{ hooks: [{ type: "command" }] }] },
  },
]) {
  test(`a skill that ${title} adds no matcher mismatch and no pi-subagents need`, async (t) => {
    // arrange
    const plugin = await guardSkill(t, {});
    plugin.resolution.componentPaths.skills.unshift("more");
    await addSkill(plugin.pluginRoot, dir, frontmatter, {
      ...modelSwitchHooks("opus"),
      PreToolUse: [{ matcher: "Agent", hooks: [command] }],
      ...hooks,
    });
    const before = structuredClone(plugin.resolution);

    // act
    const dirty = await resolveSkillHooks(plugin, readers);

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(plugin.resolution, before);
  });
}

for (const { title, hooks } of [
  { title: "an admitted hook", hooks: { PreToolUse: groups } },
  { title: "an event never run from skills", hooks: { SessionStart: groups } },
  {
    title: "a PostModelSwitch hook on a Claude Code model name",
    hooks: { PostModelSwitch: [{ matcher: "claude-opus-4-6", hooks: [command] }] },
  },
  { title: "an unknown event", hooks: { NotAnEvent: groups } },
  {
    title: "an invalid agent hook",
    hooks: { PreToolUse: [{ hooks: [{ type: "agent" }] }] },
  },
  { title: "a non-mapping", hooks: "invalid" },
  { title: "no hooks", hooks: undefined },
]) {
  test(`leaves the resolution unchanged for ${title}`, async (t) => {
    // arrange
    const plugin = await guardSkill(t, hooks);
    const before = structuredClone(plugin.resolution);

    // act
    const dirty = await resolveSkillHooks(plugin, readers);

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(plugin.resolution, before);
  });
}

test("ignores a duplicate skill that loses to the conventional skills folder", async (t) => {
  // arrange
  const plugin = await guardSkill(t, {});
  const duplicate = path.join(plugin.pluginRoot, "more", "guard");
  await mkdir(duplicate, { recursive: true });
  await writeFile(
    path.join(duplicate, "SKILL.md"),
    `---\nhooks: ${JSON.stringify(unsupported)}\n---\n`,
  );
  plugin.resolution.componentPaths.skills.unshift("more");
  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, before);
});

test("D-RG17-09: collects the hosts of a skill whose frontmatter only the repair reads", async (t) => {
  // arrange
  const plugin = await guardSkill(t, {});
  const hooks = { Stop: [{ hooks: [{ type: "http", url: "http://localhost:9001/" }] }] };
  await writeFile(
    path.join(plugin.pluginRoot, "skills", "guard", "SKILL.md"),
    `---\ndisallowed-tools: *\nhooks: ${JSON.stringify(hooks)}\n---\n`,
  );
  const before = structuredClone(plugin.resolution);

  // act
  const dirty = await resolveSkillHooks(plugin, readers);

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(plugin.resolution, {
    ...before,
    skillHttpHookHosts: ["localhost:9001"],
  });
});

for (const { title, readFileText } of [
  { title: "unreadable", readFileText: () => Promise.reject(new Error("unreadable")) },
  { title: "malformed", readFileText: () => Promise.resolve("---\nhooks: [\n---\n") },
]) {
  test(`ignores a skill source that is ${title}`, async (t) => {
    // arrange
    const plugin = await guardSkill(t, unsupported);
    const before = structuredClone(plugin.resolution);

    // act
    const dirty = await resolveSkillHooks(plugin, { readFileText });

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(plugin.resolution, before);
  });
}

test("counts the hooks once when two folders give the same skill under the manifest name", async (t) => {
  // arrange
  const plugin = await guardSkill(t, {});
  await addSkill(plugin.pluginRoot, "skills/review", "", modelSwitchHooks("opus"));
  await addSkill(plugin.pluginRoot, "skills/tools-review", "", modelSwitchHooks("opus"));

  // act
  await resolveSkillHooks({ ...plugin, prefix: "tools" }, readers);

  // assert
  assert.deepStrictEqual(plugin.resolution.hookMatcherMismatches, [
    { event: "PostModelSwitch", matcher: "opus" },
  ]);
});

test("reads the hooks of a skill linked to a shared marketplace file", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(os.tmpdir(), "linked-skill-hooks-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const pluginRoot = path.join(root, "plugin");
  const folder = path.join(pluginRoot, "skills", "guard");
  await mkdir(folder, { recursive: true });
  const file = path.join(root, "shared.md");
  await writeFile(file, `---\nhooks: ${JSON.stringify(unsupported)}\n---\n`);
  await symlink(file, path.join(folder, "SKILL.md"));
  const resolution = {
    supported: ["skills"],
    unsupported: [] as string[],
    notes: [],
    componentPaths: { skills: ["skills"], commands: [], agents: [], workflows: [] },
    boundary: { pluginRoot, roots: [pluginRoot, root], label: "plugin and marketplace" },
  };

  // act
  await resolveSkillHooks({ prefix: "demo", pluginRoot, resolution }, readers);

  // assert
  assert.deepStrictEqual(resolution.unsupported, ["hooks"]);
});
