import assert from "node:assert/strict";
import { mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  discoverOutputStyles,
  forcedStyleWarnings,
} from "../../extensions/pi-claude-marketplace/domain/output-styles.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

test("a declared folder replaces the default scan and accepts only plain markdown files", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "styles-");
  const root = path.join(cwd, "plugin");
  const dir = path.join(root, "styles");
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, "brief.md"),
    "---\nname: Short\ndescription: '  Short   answers '\nforce-for-plugin: true\n---\nWrite briefly.\n",
  );
  await writeFile(path.join(dir, "later.md"), "---\nname: Short\n---\nIgnored duplicate.");
  await writeFile(path.join(dir, "empty.md"), " ");
  await writeFile(path.join(dir, "bad.md"), "---\nname: [\n---\nBroken");
  await writeFile(path.join(dir, ".hidden.md"), "Ignored.");
  await writeFile(path.join(dir, "also.txt"), "Ignored.");
  await symlink(path.join(dir, "brief.md"), path.join(dir, "link.md"));
  const reads: string[] = [];

  // act
  const styles = await discoverOutputStyles(
    [{ outputStyles: "./styles" }],
    "demo",
    root,
    () => Promise.resolve("dir"),
    (file) => {
      reads.push(file);
      return readFile(file, "utf8");
    },
  );

  // assert
  assert.deepStrictEqual(styles, [
    {
      name: "demo:bad",
      description: "",
      prompt: "Broken",
      keepCodingInstructions: false,
      forceForPlugin: false,
    },
    {
      name: "demo:Short",
      description: "Short answers",
      prompt: "Write briefly.",
      keepCodingInstructions: false,
      forceForPlugin: true,
    },
  ]);
  assert.deepStrictEqual(
    reads,
    ["bad.md", "brief.md", "empty.md", "later.md"].map((file) => path.join(dir, file)),
  );
  assert.deepStrictEqual(forcedStyleWarnings(styles), [
    { kind: "discovery", message: "This plugin forces output style demo:Short when enabled." },
  ]);
});

test("an experimental declaration keeps file order and skips paths that leave the plugin", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "styles-");
  const root = path.join(cwd, "plugin");
  await mkdir(root);
  await symlink(path.join(cwd, "other.md"), path.join(root, "other.md"));
  const paths = [
    "./z.md",
    "./other.md",
    "../outside.md",
    "./a.md",
    "./missing",
    "./unreadable.md",
    42,
  ];
  const reads: string[] = [];

  // act
  const styles = await discoverOutputStyles(
    [null, { experimental: { outputStyles: paths } }],
    "demo",
    root,
    () => Promise.resolve("file"),
    (file) => {
      reads.push(file);
      if (file.endsWith("unreadable.md")) {
        return Promise.reject(new Error("permission denied"));
      }

      return Promise.resolve("---\nkeep-coding-instructions: true\n---\nTeach.");
    },
  );

  // assert
  assert.deepStrictEqual(styles, [
    {
      name: "demo:z",
      description: "",
      prompt: "Teach.",
      keepCodingInstructions: true,
      forceForPlugin: false,
    },
    {
      name: "demo:a",
      description: "",
      prompt: "Teach.",
      keepCodingInstructions: true,
      forceForPlugin: false,
    },
  ]);
  assert.deepStrictEqual(reads, [
    path.join(root, "z.md"),
    path.join(root, "a.md"),
    path.join(root, "unreadable.md"),
  ]);
  assert.deepStrictEqual(forcedStyleWarnings(styles), []);
});

test("a plugin without a declaration probes output-styles and issues no force notice", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "styles-");
  const probes: string[] = [];

  // act
  const styles = await discoverOutputStyles(
    [{}],
    "demo",
    cwd,
    (file) => {
      probes.push(file);
      return Promise.resolve(null);
    },
    () => Promise.reject(new Error("No file")),
  );

  // assert
  assert.deepStrictEqual(styles, []);
  assert.deepStrictEqual(probes, [path.join(cwd, "output-styles")]);
  assert.deepStrictEqual(forcedStyleWarnings(undefined), []);
});
