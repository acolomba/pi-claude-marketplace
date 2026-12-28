import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { judgeEngines } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/engine-check.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

test("needs no file when the range fits", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "fit-");

  // act
  const answer = await judgeEngines({
    entry: { name: "tool", source: "./tool", engines: { "claude-code": "*" } },
    resolved: { pluginRoot: path.join(cwd, "gone") },
    marketplace: { marketplaceRoot: cwd, marketplaceSource: "./tools" },
  });

  // assert
  assert.equal(answer, undefined);
});

for (const [
  kind,
  source,
  marketplaceSource,
  releaseVersion,
  manifestVersion,
  entryVersion,
  expected,
] of [
  ["noted", "./tool", "./tools", undefined, "1", "2", "1"],
  ["refused", "./tool", "https://example.org/tools", "3", "1", "2", "3"],
  ["refused", "./tool", "https://example.org/tools", undefined, "1", "2", "1"],
  ["refused", { source: "github", repo: "a/b" }, "./tools", undefined, undefined, "2", "2"],
  ["refused", "./tool", "https://example.org/tools", undefined, undefined, undefined, undefined],
] as const) {
  test(kind + " with plugin version " + String(expected), async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "misfit-");
    const pluginRoot = path.join(cwd, "tool");
    await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "tool", version: manifestVersion }),
    );

    // act
    const answer = await judgeEngines({
      entry: { name: "tool", source, ...(entryVersion !== undefined && { version: entryVersion }) },
      resolved: { pluginRoot, manifestEngines: { "claude-code": ">99" } },
      marketplace: { marketplaceRoot: cwd, marketplaceSource },
      releaseVersion,
    });

    // assert
    assert.equal(answer?.kind, kind);
    assert.ok(answer);
    if (answer.kind === "refused") {
      assert.equal(answer.error.version, expected);
    } else {
      assert.match(answer.note, /^"tool" 1 needs Claude Code/u);
    }
  });
}
