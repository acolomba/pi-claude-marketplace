/**
 * @fileoverview Checks how the cucumber harness resolves the folders a Pi
 * child runs in. Every location is resolved to its realpath and must lie
 * inside the temporary directory and outside the repository. A scenario can
 * keep the spelling of the agent folder, such as a symbolic link to this
 * project's `.pi` folder or a folder under a linked parent that does not exist
 * yet, so the scope-roots check sees that spelling (ISO-02), or a path
 * relative to the folder Pi runs in (D-SI-01). The kept spelling passes only
 * when the realpath of its nearest existing folder meets the same rules.
 * A scenario can also leave PI_CODING_AGENT_DIR out of Pi's environment, so Pi
 * derives its agent folder from HOME, which stays the sandbox home (WISO-01).
 */

import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import { resolveRpcSandbox, rpcChildEnvironment } from "../../features/lib/pi-rpc.ts";

import type { RpcSandbox } from "../../features/lib/pi-rpc.ts";
import type { TestContext } from "node:test";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

interface SandboxFolders {
  readonly root: string;
  readonly home: string;
  readonly agentDir: string;
  readonly cwd: string;
}

// A new realpath sandbox under the temporary directory, removed after the case.
async function sandboxFolders(t: TestContext): Promise<SandboxFolders> {
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "pi-rpc-sandbox-")));
  t.after(() => rm(root, { recursive: true, force: true }));
  const folders = {
    root,
    home: path.join(root, "home"),
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "project"),
  };
  await Promise.all([folders.home, folders.agentDir, folders.cwd].map((folder) => mkdir(folder)));
  return folders;
}

function keptSpelling(folders: SandboxFolders, agentDir: string): RpcSandbox {
  return { home: folders.home, agentDir, cwd: folders.cwd, keepAgentDirSpelling: true };
}

describe("resolveRpcSandbox", () => {
  test("ISO-02: keeps an agent folder spelled as a link to this project's .pi folder", async (t) => {
    const folders = await sandboxFolders(t);
    const link = path.join(folders.home, "agent-link");
    await mkdir(path.join(folders.cwd, ".pi"));
    await symlink(path.join(folders.cwd, ".pi"), link);

    assert.deepStrictEqual(await resolveRpcSandbox(keptSpelling(folders, link)), {
      home: folders.home,
      agentDir: link,
      cwd: folders.cwd,
    });
  });

  test("ISO-02: keeps an agent folder that does not exist yet under a linked parent", async (t) => {
    const folders = await sandboxFolders(t);
    const parent = path.join(folders.home, "project-link");
    await symlink(folders.cwd, parent);
    const spelling = path.join(parent, ".pi");

    assert.deepStrictEqual(await resolveRpcSandbox(keptSpelling(folders, spelling)), {
      home: folders.home,
      agentDir: spelling,
      cwd: folders.cwd,
    });
  });

  test("ISO-02: refuses a kept spelling whose nearest existing folder lies outside the temporary directory", async (t) => {
    const folders = await sandboxFolders(t);
    const link = path.join(folders.home, "root-link");
    await symlink(path.parse(folders.root).root, link);
    const spelling = path.join(link, "pi-rpc-sandbox-missing", ".pi");

    await assert.rejects(resolveRpcSandbox(keptSpelling(folders, spelling)), {
      message: `runRpcSession: sandbox location ${spelling} is outside ${await realpath(tmpdir())}`,
    });
  });

  test("ISO-02: refuses a kept spelling whose nearest existing folder lies inside the repository", async (t) => {
    const folders = await sandboxFolders(t);
    const link = path.join(folders.home, "repository-link");
    await symlink(REPO_ROOT, link);
    const spelling = path.join(link, "pi-rpc-sandbox-missing");
    const repoRoot = await realpath(REPO_ROOT);

    await assert.rejects(resolveRpcSandbox(keptSpelling(folders, spelling)), {
      message:
        `runRpcSession: sandbox location ${spelling} is inside the repository ${repoRoot}, ` +
        "where Pi asks for project trust; point TMPDIR outside the repository",
    });
  });

  test("D-SI-01: keeps an agent folder spelled relative to the folder pi runs in", async (t) => {
    const folders = await sandboxFolders(t);
    const spelling = path.relative(folders.cwd, folders.agentDir);

    assert.deepStrictEqual(await resolveRpcSandbox(keptSpelling(folders, spelling)), {
      home: folders.home,
      agentDir: spelling,
      cwd: folders.cwd,
    });
  });

  test("D-SI-01: refuses a relative kept spelling that reaches outside the temporary directory", async (t) => {
    const folders = await sandboxFolders(t);
    const spelling = path.relative(folders.cwd, path.parse(folders.root).root);

    await assert.rejects(resolveRpcSandbox(keptSpelling(folders, spelling)), {
      message: `runRpcSession: sandbox location ${spelling} is outside ${await realpath(tmpdir())}`,
    });
  });

  test("ISO-02: refuses a kept spelling that is not normalized", async (t) => {
    const folders = await sandboxFolders(t);
    const spelling = `${folders.home}${path.sep}..${path.sep}agent`;

    await assert.rejects(resolveRpcSandbox(keptSpelling(folders, spelling)), {
      message: `runRpcSession: kept agent folder ${spelling} is not a normalized path`,
    });
  });

  test("resolves an agent folder spelled as a link when the spelling is not kept", async (t) => {
    const folders = await sandboxFolders(t);
    const link = path.join(folders.home, "agent-link");
    await symlink(folders.agentDir, link);

    assert.deepStrictEqual(
      await resolveRpcSandbox({ home: folders.home, agentDir: link, cwd: folders.cwd }),
      { home: folders.home, agentDir: folders.agentDir, cwd: folders.cwd },
    );
  });
});

describe("rpcChildEnvironment", () => {
  test("WISO-01: leaves PI_CODING_AGENT_DIR out and keeps HOME at the sandbox home when the variable is unset", async (t) => {
    const folders = await sandboxFolders(t);
    const agentDir = path.join(folders.home, ".pi", "agent");
    await mkdir(agentDir, { recursive: true });
    const sandbox = await resolveRpcSandbox({
      home: folders.home,
      agentDir,
      cwd: folders.home,
      agentDirVariable: "unset",
    });

    const environment = rpcChildEnvironment(sandbox);

    assert.strictEqual(sandbox.agentDirVariable, "unset");
    assert.strictEqual(Object.hasOwn(environment, "PI_CODING_AGENT_DIR"), false);
    assert.strictEqual(environment.HOME, folders.home);
  });

  test("sets PI_CODING_AGENT_DIR to the sandbox agent folder when the variable is not unset", async (t) => {
    const folders = await sandboxFolders(t);
    const sandbox = await resolveRpcSandbox({
      home: folders.home,
      agentDir: folders.agentDir,
      cwd: folders.cwd,
    });

    const environment = rpcChildEnvironment(sandbox);

    assert.strictEqual(environment.PI_CODING_AGENT_DIR, folders.agentDir);
    assert.strictEqual(environment.HOME, folders.home);
  });
});
