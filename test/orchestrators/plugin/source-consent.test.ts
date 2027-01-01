import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  materializeCommand,
  sourceHelperHeaders,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/source-consent.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

async function install(t: TestContext) {
  const { agentDir, cwd, home } = await createHermeticEnvironment(t, "plugin-consent-");
  const tree = path.join(cwd, "tree");
  await mkdir(tree);
  const directory = path.join(home, "plugin");
  await mkdir(directory);
  await writeFile(path.join(directory, "SKILL.md"), "skill");
  const prompts: string[][] = [];
  const confirmSource = {
    plugin: "hello",
    marketplace: "local",
    scope: "user" as const,
    confirm: (title: string, message: string) => {
      prompts.push([title, message]);
      return Promise.resolve(true);
    },
  };
  const request = {
    plugin: "hello",
    marketplace: "local",
    scope: "user" as const,
    scopeRoot: agentDir,
    cwd,
    marketplaceIdentity: "local/path",
    isCurrent: () => Promise.resolve(true),
    command: 'touch started && echo "$HOME/plugin"',
    confirmSource,
  };
  return { request, cwd, tree, home, agentDir, prompts };
}

describe("materializeCommand", () => {
  test("asks before running the command and copies its skill", async (t) => {
    // arrange
    const { request, tree, prompts } = await install(t);

    // act
    const root = await materializeCommand(request, tree);

    // assert
    assert.deepStrictEqual(prompts, [
      [
        "Run this command for hello@local?",
        'touch started && echo "$HOME/plugin"\nIt runs with your permissions and can access files and the network.',
      ],
    ]);
    assert.strictEqual(root, tree);
    assert.strictEqual(await readFile(path.join(root, "SKILL.md"), "utf8"), "skill");
  });

  for (const refused of [
    "missing",
    "declined",
    "another target",
    "another catalog",
    "another scope",
    "aborted",
    "invalid command",
  ]) {
    test("makes no launch when the request is " + refused, async (t) => {
      // arrange
      const { request, tree, home } = await install(t);
      const { confirmSource, ...target } = request;
      const attempts: Record<string, Parameters<typeof materializeCommand>[0]> = {
        missing: target,
        declined: {
          ...request,
          confirmSource: { ...confirmSource, confirm: () => Promise.resolve(false) },
        },
        "another target": { ...request, plugin: "other" },
        "another catalog": { ...request, marketplace: "other" },
        "another scope": { ...request, scope: "project" },
        aborted: { ...request, signal: AbortSignal.abort() },
        "invalid command": { ...request, command: "touch    started" },
      };
      const attempt = attempts[refused];
      assert.ok(attempt);

      // act
      await assert.rejects(
        materializeCommand(attempt, tree),
        new Error("The plugin source command needs your approval."),
      );

      // assert
      assert.deepStrictEqual((await readdir(home)).sort(), [".pi", "plugin"]);
    });
  }

  test("reuses an exact approval for a second direct request", async (t) => {
    // arrange
    const { request, tree, cwd, prompts } = await install(t);
    const next = path.join(cwd, "next");
    await mkdir(next);
    await materializeCommand(request, tree);

    // act
    await materializeCommand(request, next);

    // assert
    assert.strictEqual(prompts.length, 1);
    assert.strictEqual(await readFile(path.join(next, "SKILL.md"), "utf8"), "skill");
  });

  test("rechecks the catalog even when the producer is already approved", async (t) => {
    // arrange
    const { request, tree, cwd, prompts } = await install(t);
    const next = path.join(cwd, "next");
    await mkdir(next);
    await materializeCommand(request, tree);
    const stale = { ...request, isCurrent: () => Promise.resolve(false) };

    // act
    await assert.rejects(materializeCommand(stale, next), /needs your approval/u);

    // assert
    assert.strictEqual(prompts.length, 1);
    assert.deepStrictEqual(await readdir(next), []);
  });

  test("a stored approval does not authorize an indirect request", async (t) => {
    // arrange
    const { request, tree, cwd, prompts } = await install(t);
    const next = path.join(cwd, "next");
    await mkdir(next);
    await materializeCommand(request, tree);
    const { confirmSource: _confirmSource, ...indirect } = request;

    // act
    await assert.rejects(materializeCommand(indirect, next), /needs your approval/u);

    // assert
    assert.strictEqual(prompts.length, 1);
    assert.deepStrictEqual(await readdir(next), []);
  });
});

describe("sourceHelperHeaders", () => {
  test("asks every time and masks the archive query in the prompt", async (t) => {
    // arrange
    const { agentDir, request, prompts } = await install(t);
    const command = 'printf \'{"Authorization":"secret"}\'';
    const helper = {
      ...request,
      command,
      url: "https://example.org/archive?token=secret",
      strict: false,
    };

    // act
    const first = await sourceHelperHeaders(helper);
    const second = await sourceHelperHeaders(helper);

    // assert
    assert.deepStrictEqual(first, { Authorization: "secret" });
    assert.deepStrictEqual(second, { Authorization: "secret" });
    const prompt = [
      "Run this command for hello@local?",
      command +
        "\nhttps://example.org/archive?[redacted]\nIt runs with your permissions and can access files and the network.",
    ];
    assert.deepStrictEqual(prompts, [prompt, prompt]);
    assert.deepStrictEqual(await readdir(agentDir), []);
  });

  test("refuses a helper unless strict is false", async (t) => {
    // arrange
    const { request, prompts } = await install(t);

    // act
    await assert.rejects(
      sourceHelperHeaders({ ...request, url: "https://example.org/plugin" }),
      new Error("The plugin source command needs your approval."),
    );

    // assert
    assert.deepStrictEqual(prompts, []);
  });

  test("refuses a changed URL after the prompt", async (t) => {
    // arrange
    const { request, home } = await install(t);
    const helper = { ...request, url: "https://example.org/plugin", strict: false };
    helper.confirmSource = {
      ...request.confirmSource,
      confirm: () => {
        helper.url += "?key=secret";
        return Promise.resolve(true);
      },
    };

    // act
    await assert.rejects(
      sourceHelperHeaders(helper),
      new Error("The plugin source command needs your approval."),
    );

    // assert
    assert.deepStrictEqual((await readdir(home)).sort(), [".pi", "plugin"]);
  });
});
