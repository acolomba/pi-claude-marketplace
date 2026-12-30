import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import { materializeNpm } from "../../extensions/pi-claude-marketplace/platform/npm-source.ts";
import { NpmRegistry, npmConfigText } from "../../features/lib/npm-registry.ts";

import type {
  PackageManagerRun,
  PackageManagerRequest,
  PackageManagerRunner,
} from "../../extensions/pi-claude-marketplace/platform/package-manager.ts";

async function staging(t: TestContext) {
  const work = await mkdtemp(join(tmpdir(), "npm-plugin-"));
  t.after(async () => {
    await rm(work, { force: true, recursive: true });
  });
  const tree = join(work, "tree");
  await mkdir(tree);
  return { work, tree };
}

for (const [reason, source] of [
  ["an alias hidden in a separate version", { package: "demo", version: "npm:other@1" }],
  ["a git source", { package: "git+https://example.org/demo.git" }],
  ["a relative path", { package: "./demo" }],
  ["an option", { package: "--help" }],
  ["a directory in the selector", { package: "demo", version: "file:../demo" }],
  ["a tarball in the selector", { package: "demo", version: "https://example.org/demo.tgz" }],
  [
    "a registry with credentials",
    { package: "demo", registry: "https://user:password@example.org" },
  ],
  ["a tarball with credentials", { package: "https://user:password@example.org/demo.tgz" }],
  [
    "a GitHub release",
    { package: "https://www.github.com./a/b/releases/download/latest/demo.tgz" },
  ],
  ["a gist", { package: "https://gist.github.com/a/b/demo.tgz" }],
  ["a Bitbucket archive", { package: "https://bitbucket.org/a/b/downloads/demo.tgz" }],
  ["a GitLab archive", { package: "https://gitlab.com/a/b/-/archive/main/demo.tgz" }],
  ["a sourcehut archive", { package: "https://git.sr.ht/~a/demo/archive/main.tar.gz" }],
] as const) {
  test(`refuses ${reason} before packing`, async (t) => {
    // arrange
    const { work, tree } = await staging(t);
    const run = t.mock.fn<PackageManagerRunner>(() => Promise.resolve(reply("unexpected")));

    // act
    const pack = materializeNpm(source, work, tree, undefined, run);

    // assert
    await assert.rejects(pack, { message: "Invalid npm plugin source." });
    assert.strictEqual(run.mock.callCount(), 0);
  });
}

test("packs a large scoped registry release without scripts or dependencies", async (t) => {
  // arrange
  const { work, tree } = await staging(t);
  const registry = await NpmRegistry.start();
  t.after(() => registry.close());
  // The pack JSON lists each file, exceeding the usual 64 KiB capture.
  const release = registry.servePlugin({ name: "@fixture/demo", version: "1.0.0" }, 1_000);
  const config = join(work, "user-config");
  await writeFile(config, npmConfigText(registry));
  const previous = process.env;
  t.after(() => {
    process.env = previous;
  });
  process.env = { HOME: work, PATH: previous.PATH, npm_config_userconfig: config };
  const source = { package: release.name, version: "^1", registry: `http://${registry.address}/` };

  // act
  const packed = await materializeNpm(source, work, tree, new AbortController().signal);

  // assert
  assert.strictEqual(packed, tree);
  assert.strictEqual(await readFile(join(tree, "docs/999.txt"), "utf8"), "doc");
  assert.deepStrictEqual(
    await readFile(join(tree, ".claude-plugin/plugin.json")),
    Buffer.from('{"name":"demo","version":"1.0.0"}'),
  );
  assert.deepStrictEqual(
    [...new Set(registry.requestsSince(0).map(({ path }) => path))],
    ["/@fixture%2fdemo", "/@fixture/demo/-/demo-1.0.0.tgz"],
  );
  assert.deepStrictEqual(
    registry.requestsSince(0).filter(({ path }) => path.endsWith(".tgz")),
    [{ method: "GET", path: "/@fixture/demo/-/demo-1.0.0.tgz", status: 200 }],
  );
  assert.strictEqual((await readdir(work)).includes("npm-script-ran"), false);
});

function reply(stdout: string): PackageManagerRun {
  return { code: 0, stdout, stderr: "private token", timedOut: false };
}

function release() {
  return { name: "demo", version: "1.0.0", filename: "demo-1.0.0.tgz" };
}

for (const { reason, output } of [
  { reason: "non-JSON", output: reply("private token") },
  { reason: "non-array JSON", output: reply("{}") },
  { reason: "invalid metadata", output: reply("[{}]") },
  { reason: "two artifacts", output: reply(JSON.stringify([release(), release()])) },
  { reason: "wrong package", output: reply(JSON.stringify([{ ...release(), name: "wrong" }])) },
  { reason: "wrong release", output: reply(JSON.stringify([{ ...release(), version: "2.0.0" }])) },
  { reason: "a missing tarball", output: reply(JSON.stringify([release()])) },
  { reason: "timeout", output: { ...reply("secret"), timedOut: true } },
  { reason: "failed launch", output: { ...reply("secret"), error: new Error("secret") } },
  { reason: "failed command", output: { ...reply("secret"), code: 1 } },
  { reason: "truncation", output: { ...reply("secret"), truncated: ["stdout"] as const } },
]) {
  test(`redacts the npm failure on ${reason}`, async (t) => {
    // arrange
    const { work, tree } = await staging(t);
    const source = { package: "demo@1.0.0", version: "2.0.0" };

    // act & assert
    await assert.rejects(
      materializeNpm(source, work, tree, undefined, () => Promise.resolve(output)),
      { message: "Invalid npm plugin source." },
    );
  });
}

for (const spec of [
  "https://example.org/plugin.tgz",
  "https://gitlab.com/api/v4/projects/1/packages/npm/demo/-/demo.tgz",
  "demo@next",
]) {
  test(`packs ${spec} as one literal argument with scripts disabled`, async (t) => {
    // arrange
    const { work, tree } = await staging(t);
    const requests: PackageManagerRequest[] = [];
    const run: PackageManagerRunner = (request) => {
      requests.push(request);
      return Promise.resolve(reply("[]"));
    };

    // act
    const pack = materializeNpm({ package: spec }, work, tree, undefined, run);

    // assert
    await assert.rejects(pack, Error);
    assert.deepStrictEqual(requests, [
      {
        command: "npm",
        args: ["pack", "--ignore-scripts", "--json", "--", spec],
        cwd: work,
        env: {
          npm_config_cache: join(work, "npm-cache"),
          npm_config_logs_dir: join(work, "npm-logs"),
          npm_config_pack_destination: work,
          npm_config_git: join(work, "git-is-disabled"),
        },
      },
    ]);
  });
}

test("never contacts a non-default HTTP tarball origin even with a matching override", async (t) => {
  // arrange
  const { work, tree } = await staging(t);
  const source = { package: "http://other.test/demo.tgz", registry: "http://other.test" };
  const commands: Array<readonly string[]> = [];
  const run: PackageManagerRunner = ({ args }) => {
    commands.push(args);
    return Promise.resolve(reply("http://registry.test/"));
  };

  // act
  const pack = materializeNpm(source, work, tree, undefined, run);

  // assert
  await assert.rejects(pack, Error);
  assert.deepStrictEqual(commands, [["config", "get", "registry", "--workspaces=false"]]);
});

test("refuses an artifact symlink even if npm names it", async (t) => {
  // arrange
  const { work, tree } = await staging(t);
  await symlink(join(work, "package.json"), join(work, release().filename));

  // act & assert
  await assert.rejects(
    materializeNpm({ package: "demo" }, work, tree, undefined, () =>
      Promise.resolve(reply(JSON.stringify([release()]))),
    ),
    { message: "Invalid npm plugin source." },
  );
});

test("refuses a tarball whose manifest differs from the packed release", async (t) => {
  // arrange
  const { work, tree } = await staging(t);
  const registry = await NpmRegistry.start();
  t.after(() => registry.close());
  const wrong = registry.serve({ name: "other", version: "1.0.0" });
  const response = await fetch(wrong.resolved);
  await writeFile(join(work, release().filename), Buffer.from(await response.arrayBuffer()));

  // act & assert
  await assert.rejects(
    materializeNpm({ package: "demo" }, work, tree, undefined, () =>
      Promise.resolve(reply(JSON.stringify([release()]))),
    ),
    { message: "Invalid npm plugin source." },
  );
});
