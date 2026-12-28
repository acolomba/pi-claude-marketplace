import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  copyManifestBoundary,
  inPlaceManifestBoundary,
} from "../../extensions/pi-claude-marketplace/domain/manifest-containment.ts";
import {
  honoredSettings,
  readPluginSettings,
} from "../../extensions/pi-claude-marketplace/domain/plugin-settings.ts";

function captureDebug(t: TestContext) {
  const previous = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previous;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const log = t.mock.method(console, "error", () => undefined);
  return (reason?: string) => {
    const messages = log.mock.calls.map((call) => String(call.arguments[0]));
    assert.strictEqual(messages.length, reason === undefined ? 0 : 1);
    if (reason !== undefined) {
      assert.ok(messages[0]);
      assert.match(messages[0], /^\[plugins\] settings.json of .*: counts as no file, /);
      assert.ok(messages[0].endsWith(reason));
      assert.ok(!messages[0].includes("secret"));
    }
  };
}

const agent = { agent: "reviewer" };
const status = { subagentStatusLine: { type: "command", command: "show" } };
const boundary = copyManifestBoundary("/plugins/demo");

describe("honoredSettings", () => {
  test("ignores a non-object setting", () => {
    // arrange
    const settings = ["reviewer"];

    // act
    const honored = honoredSettings(settings);

    // assert
    assert.strictEqual(honored, undefined);
  });
});

describe("readPluginSettings", () => {
  for (const { description, settings, expected } of [
    { description: "keeps an empty agent", settings: { agent: "" }, expected: { agent: "" } },
    {
      description: "keeps only honored keys",
      settings: {
        ...agent,
        model: "opus",
        subagentStatusLine: { ...status.subagentStatusLine, extra: true },
      },
      expected: { ...agent, ...status },
    },
    {
      description: "ignores different casing",
      settings: { Agent: "reviewer" },
      expected: undefined,
    },
    {
      description: "ignores a numeric agent and a null line",
      settings: { agent: 4, subagentStatusLine: null },
      expected: undefined,
    },
    {
      description: "ignores a different line type",
      settings: { agent: [], subagentStatusLine: { type: "other", command: "show" } },
      expected: undefined,
    },
    {
      description: "ignores a non-text command",
      settings: { subagentStatusLine: { type: "command", command: 1 } },
      expected: undefined,
    },
  ]) {
    for (const source of ["file", "manifest"]) {
      test(`${description} in the ${source}`, async (t) => {
        // arrange
        const checkLog = captureDebug(t);
        const manifest = source === "manifest" ? { settings } : null;
        const text = JSON.stringify(source === "file" ? settings : { model: "opus" });

        // act
        const honored = await readPluginSettings(boundary, manifest, () => Promise.resolve(text));

        // assert
        assert.deepStrictEqual(honored, expected);
        checkLog();
      });
    }
  }

  for (const { text, reason } of [
    { text: "", reason: "it is no JSON" },
    { text: "secret", reason: "it is no JSON" },
    ...["null", "42", "[]"].map((text) => ({ text, reason: "it is no object" })),
  ]) {
    test(`falls back to the manifest for ${JSON.stringify(text)}`, async (t) => {
      // arrange
      const checkLog = captureDebug(t);

      // act
      const honored = await readPluginSettings(boundary, { settings: status }, () =>
        Promise.resolve(text),
      );

      // assert
      assert.deepStrictEqual(honored, status);
      checkLog(reason);
    });
  }

  for (const code of ["ENOENT", "EACCES", undefined]) {
    test(`falls back after a read error with code ${code}`, async (t) => {
      // arrange
      const checkLog = captureDebug(t);
      const error = Object.assign(new Error("secret"), { code });

      // act
      const honored = await readPluginSettings(boundary, { settings: agent }, () =>
        Promise.reject(error),
      );

      // assert
      assert.deepStrictEqual(honored, agent);
      checkLog(code === "ENOENT" ? undefined : `it cannot be read (${code ?? "unknown"})`);
    });
  }

  for (const { target, inPlace, allowed, reason } of [
    { target: "inside", inPlace: false, allowed: true, reason: undefined },
    { target: "../shared", inPlace: true, allowed: true, reason: undefined },
    {
      target: "../shared",
      inPlace: false,
      allowed: false,
      reason: "a link leads out of the plugin",
    },
    {
      target: "../../outside",
      inPlace: true,
      allowed: false,
      reason: "a link leads out of the plugin",
    },
    { target: "missing", inPlace: false, allowed: false, reason: undefined },
    {
      target: "settings.json",
      inPlace: false,
      allowed: false,
      reason: "it cannot be read (ELOOP)",
    },
  ]) {
    test(`checks a link to ${target} in a ${inPlace ? "marketplace" : "copy"} before opening it`, async (t) => {
      // arrange
      const checkLog = captureDebug(t);
      const root = await mkdtemp(path.join(tmpdir(), "plugin-settings-"));
      t.after(() => rm(root, { recursive: true, force: true }));
      const marketplace = path.join(root, "marketplace");
      const plugin = path.join(marketplace, "demo");
      await mkdir(plugin, { recursive: true });
      if (target !== "missing" && target !== "settings.json") {
        await writeFile(path.resolve(plugin, target), "\uFEFF" + JSON.stringify(agent));
      }

      await symlink(target, path.join(plugin, "settings.json"));
      const scope = inPlace
        ? inPlaceManifestBoundary(plugin, marketplace)
        : copyManifestBoundary(plugin);
      const readText = t.mock.fn((file: string) => readFile(file, "utf8"));

      // act
      const honored = await readPluginSettings(scope, { settings: status }, readText);

      // assert
      assert.strictEqual(readText.mock.callCount(), allowed ? 1 : 0);
      assert.deepStrictEqual(honored, allowed ? agent : status);
      checkLog(reason);
    });
  }
});
