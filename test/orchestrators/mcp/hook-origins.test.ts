import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { readHookMcpOrigins } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/hook-origins.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { restoreEnvironmentAfter } from "../../platform/process-environment.ts";

import type { TestContext } from "node:test";

const TOOL = { piName: "mcp__my_server__echo", builtinServer: undefined };
const ADAPTER = { ...TOOL, reachedServer: "my-server" };
const BUILTIN = { ...TOOL, builtinServer: "my-server" };
const NAMESPACE = { ...TOOL, adapterNamespace: "mcp__my_server" };
const USER = { name: "my-server", source: "user" };
const PROJECT = { name: "my-server", source: "project" };
const DEFINITION = { command: "server", env: { KEY: "secret" } };
const CONFIG = JSON.stringify({ mcpServers: { "my-server": DEFINITION } });

async function fixture(t: TestContext): Promise<{ cwd: string; user: string; project: string }> {
  restoreEnvironmentAfter(t, ["PI_MCP_CONFIG_MODE"]);
  delete process.env.PI_MCP_CONFIG_MODE;
  const { agentDir, cwd } = await createHermeticEnvironment(t, "mcp-hook-");
  const project = path.join(cwd, ".pi");
  await mkdir(project);
  return { cwd, user: agentDir, project };
}

for (const { title, entry, trusted, origin } of [
  {
    title: "keeps a user origin under a project exposure override",
    entry: { exposure: "direct" },
    trusted: true,
    origin: USER,
  },
  {
    title: "reports a project definition replacing a user server",
    entry: { url: "https://example.invalid" },
    trusted: true,
    origin: PROJECT,
  },
  {
    title: "skips an untrusted project definition",
    entry: DEFINITION,
    trusted: false,
    origin: USER,
  },
]) {
  test(title, async (t) => {
    // arrange
    const { cwd, user, project } = await fixture(t);
    await writeFile(path.join(user, "mcp.json"), CONFIG);
    await writeFile(
      path.join(project, "mcp.json"),
      JSON.stringify({ mcpServers: { "my-server": entry } }),
    );

    // act
    const server = await readHookMcpOrigins(cwd, trusted);

    // assert
    assert.deepStrictEqual(server(BUILTIN), origin);
    assert.strictEqual(server(ADAPTER), "omit");
    assert.strictEqual(server({ ...TOOL, builtinServer: "other" }), undefined);
  });
}

test("requires a verified adapter namespace or server key and leaves memory bindings to the plugin", async (t) => {
  // arrange
  const { cwd, user } = await fixture(t);
  await writeFile(
    path.join(user, "mcp-adapter.json"),
    '// user\n{"mcp-servers":{"my-server":{"socket":"example"}},}',
  );
  const memory = new Set<string>();

  // act
  const server = await readHookMcpOrigins(cwd, true, {
    memoryServers: memory,
    adapterServerNames: () => ["my-server"],
  });

  // assert
  assert.deepStrictEqual(server(ADAPTER), USER);
  assert.deepStrictEqual(server(NAMESPACE), USER);
  assert.strictEqual(server(TOOL), undefined);
  assert.strictEqual(server({ ...ADAPTER, memoryServer: "my-server" }), undefined);
  assert.strictEqual(server({ ...TOOL, adapterNamespace: "mcp__another" }), "omit");
  memory.add("my-server");
  assert.strictEqual(server(ADAPTER), undefined);
});

test("omits a shared namespace but preserves each exact server key", async (t) => {
  // arrange
  const { cwd, user } = await fixture(t);
  await writeFile(path.join(user, "mcp-adapter.json"), CONFIG);
  await writeFile(
    path.join(cwd, ".mcp.json"),
    JSON.stringify({ mcpServers: { my_server: DEFINITION } }),
  );

  // act
  const server = await readHookMcpOrigins(cwd, true, {
    adapterServerNames: () => ["my-server", "my_server"],
  });

  // assert
  assert.strictEqual(server(NAMESPACE), "omit");
  assert.deepStrictEqual(server(ADAPTER), USER);
  assert.deepStrictEqual(server({ ...TOOL, reachedServer: "my_server" }), {
    name: "my_server",
    source: "project",
  });
});

for (const { title, trusted, exclusive, origin } of [
  {
    title: "reads the trusted project adapter server",
    trusted: true,
    exclusive: false,
    origin: PROJECT,
  },
  { title: "skips untrusted adapter definitions", trusted: false, exclusive: false, origin: USER },
  {
    title: "reads only the global adapter file in exclusive mode",
    trusted: true,
    exclusive: true,
    origin: USER,
  },
]) {
  test(title, async (t) => {
    // arrange
    const { cwd, user, project } = await fixture(t);
    if (exclusive) {
      process.env.PI_MCP_CONFIG_MODE = " Exclusive ";
    }

    await writeFile(path.join(user, "mcp-adapter.json"), CONFIG);
    await writeFile(path.join(project, "mcp-adapter.json"), CONFIG);

    // act
    const server = await readHookMcpOrigins(cwd, trusted);

    // assert
    assert.deepStrictEqual(server(ADAPTER), origin);
  });
}

test("leaves marked servers to the installed plugin records", async (t) => {
  // arrange
  const { cwd, user } = await fixture(t);
  const marked = JSON.stringify({
    mcpServers: {
      "my-server": {
        ...DEFINITION,
        _piClaudeMarketplace: { plugin: "demo", marketplace: "catalog" },
      },
    },
  });
  await writeFile(path.join(user, "mcp-adapter.json"), marked);

  // act
  const server = await readHookMcpOrigins(cwd, true, { adapterServerNames: () => ["my-server"] });

  // assert
  assert.strictEqual(server(ADAPTER), undefined);
  assert.strictEqual(server(NAMESPACE), undefined);
});

for (const { title, file, text } of [
  { title: "a project import", file: "mcp-adapter.json", text: '{"imports":["claude-code"]}' },
  { title: "a malformed adapter file", file: "mcp-adapter.json", text: '{"key":"secret"' },
  { title: "a Pi server imported by the adapter", file: "mcp.json", text: CONFIG },
]) {
  test(`omits a lower origin hidden by ${title}`, async (t) => {
    // arrange
    const { cwd, user, project } = await fixture(t);
    await writeFile(path.join(user, "mcp-adapter.json"), CONFIG);
    await writeFile(path.join(project, file), text);

    // act
    const server = await readHookMcpOrigins(cwd, true);

    // assert
    assert.strictEqual(server(ADAPTER), "omit");
  });
}

test("does not label a possible ancestor import as a user definition", async (t) => {
  // arrange
  const { cwd, user } = await fixture(t);
  await writeFile(
    path.join(user, "mcp-adapter.json"),
    JSON.stringify({
      settings: { ancestorConfigRoots: [cwd] },
      mcpServers: { "my-server": DEFINITION },
    }),
  );

  // act
  const server = await readHookMcpOrigins(cwd, true);

  // assert
  assert.strictEqual(server(ADAPTER), "omit");
});

test("does not read a custom adapter path as a standard user definition", async (t) => {
  // arrange
  const { cwd, user } = await fixture(t);
  await writeFile(path.join(user, "mcp-adapter.json"), CONFIG);
  const argv = process.argv;
  t.after(() => {
    process.argv = argv;
  });
  process.argv = [...argv, "--mcp-config=elsewhere"];

  // act
  const server = await readHookMcpOrigins(cwd, true);

  // assert
  assert.strictEqual(server(ADAPTER), "omit");
});

test("an imported namesake or a missing snapshot defeats namespace attribution", async (t) => {
  // arrange
  const { cwd, user } = await fixture(t);
  await writeFile(path.join(user, "mcp-adapter.json"), CONFIG);
  const names = ["my-server", "my_server"];

  // act
  const server = await readHookMcpOrigins(cwd, true, { adapterServerNames: () => names });
  const withoutSnapshot = await readHookMcpOrigins(cwd, true);

  // assert
  assert.strictEqual(server(NAMESPACE), "omit");
  assert.strictEqual(withoutSnapshot(NAMESPACE), "omit");
  assert.strictEqual(server({ ...TOOL, reachedServer: "my_server" }), "omit");
  names.pop();
  assert.deepStrictEqual(server(NAMESPACE), USER);
});
