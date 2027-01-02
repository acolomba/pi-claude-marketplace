import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import { compilePathGlob } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts";
import {
  createBashPathMatcher,
  createPathMatcher,
} from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts";

async function project(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), "linked-paths-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const root = await realpath(directory);

  function deny(pattern: string) {
    return compilePathGlob(pattern, { cwd: root, projectRoot: root, homedir: root }, "deny");
  }

  return { root, deny };
}

test("matching the requested name needs no file lookup", async (t) => {
  // arrange
  const { root, deny } = await project(t);
  const realpathSpy = t.mock.method(fs, "realpath");
  const matches = createPathMatcher([join(root, "alias")], "linux");

  // act
  const blocked = await matches(deny("/alias"));

  // assert
  assert.strictEqual(blocked, true);
  assert.strictEqual(realpathSpy.mock.callCount(), 0);
});

test("each spelling resolves once even when only the last rule blocks the last target", async (t) => {
  // arrange
  const { root, deny } = await project(t);
  await writeFile(join(root, "open"), "text");
  await writeFile(join(root, "private"), "secret");
  await symlink("private", join(root, "alias"));
  const realpathSpy = t.mock.method(fs, "realpath");
  const matches = createPathMatcher([join(root, "open"), join(root, "alias")], "linux");

  // act
  const blocked = [await matches(deny("other")), await matches(deny("private"))];

  // assert
  assert.deepStrictEqual(blocked, [false, true]);
  assert.strictEqual(realpathSpy.mock.callCount(), 2);
});

for (const { link, target, path } of [
  { link: "dangling", target: "absent", path: "dangling" },
  { link: "broken", target: "absent", path: "broken/new/file" },
  { link: "loop", target: "loop", path: "loop" },
]) {
  test(`refuses an unresolved target at ${path}`, async (t) => {
    // arrange
    const { root, deny } = await project(t);
    await symlink(target, join(root, link));
    const matches = createPathMatcher([join(root, path)], "linux");

    // act
    const blocked = await matches(deny("private"));

    // assert
    assert.strictEqual(blocked, true);
  });
}

test("a linked parent still permits a new sibling of the denied file", async (t) => {
  // arrange
  const { root, deny } = await project(t);
  await mkdir(join(root, "real"));
  await symlink("real", join(root, "alias"), "dir");
  const matches = createPathMatcher([join(root, "alias", "new", "open")], "linux");

  // act
  const blocked = await matches(deny("real/new/private"));

  // assert
  assert.strictEqual(blocked, false);
});

for (const { platform, rule, blocked } of [
  { platform: "linux", rule: "/Alias/**", blocked: true },
  { platform: "darwin", rule: "~/Alias/*.key", blocked: true },
  { platform: "linux", rule: "/Alias/token.key", blocked: true },
  { platform: "linux", rule: "/Alias/to*.key", blocked: true },
  { platform: "linux", rule: "/Alias/*.txt", blocked: false },
  { platform: "linux", rule: "./Alias/*.key", blocked: false },
  { platform: "win32", rule: "/Alias/**", blocked: false },
] as const) {
  test(`on ${platform} a rule through ${rule} ${blocked ? "blocks" : "permits"} real/token.key`, async (t) => {
    // arrange
    const { root, deny } = await project(t);
    await mkdir(join(root, "real"));
    await symlink("real", join(root, "Alias"), "dir");
    const matches = createPathMatcher([join(root, "real", "token.key")], platform);

    // act
    const denied = await matches(deny(rule));

    // assert
    assert.strictEqual(denied, blocked);
  });
}

test("a filesystem rule through a link stops at the directory boundary", async (t) => {
  // arrange
  const { root, deny } = await project(t);
  await mkdir(join(root, "real"));
  await symlink("real", join(root, "Alias"), "dir");
  const rule = deny(`/${root}/Alias/**`);
  const inside = createPathMatcher([join(root, "real", "token")], "linux");
  const sibling = createPathMatcher([join(root, "really", "token")], "linux");

  // act
  const blocked = [await inside(rule), await sibling(rule)];

  // assert
  assert.deepStrictEqual(blocked, [true, false]);
});

test("Bash keeps a linked destination and omits its unrelated normalized namesake", async (t) => {
  // arrange
  const { root, deny } = await project(t);
  await mkdir(join(root, "public", "sub"), { recursive: true });
  await symlink("public/sub", join(root, "alias"), "dir");
  await symlink("other", join(root, "public", "key"));
  await writeFile(join(root, "public", "other"), "visible");
  const matches = createBashPathMatcher(["alias/../key"], root);

  // act
  const results = [
    await matches(deny("/key")),
    await matches(deny("/public/key")),
    await matches(deny("/public/other")),
  ];

  // assert
  assert.deepStrictEqual(results, [false, true, true]);
});

test("Bash retains normalized names when a parent is the same or unknown", async (t) => {
  // arrange
  const { root, deny } = await project(t);
  await mkdir(join(root, "sub"));
  const names = ["sub/../key", "unknown/../key", "./key", join(root, "key"), "sub/../."];

  // act
  const results = await Promise.all(
    names.map((name) => createBashPathMatcher([name], root)(deny("/key"))),
  );

  // assert
  assert.deepStrictEqual(results, [true, true, true, true, false]);
});
