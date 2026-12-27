// test/integration/mcp-adapter-entry-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-mcp-adapter's own config loader and
// OAuth check. D-08-02 / D-08-04: pi-mcp-adapter accepts two shapes this
// extension writes to `mcp-adapter.json`. Its config loader reads the
// top-level `_piClaudeMarketplace.serverChoices` store as no server, so a
// stored choice never shows up as a server after uninstall (D-08-02). Its
// OAuth check turns OAuth on for a remote entry beside clean
// non-Authorization headers, where the extension writes `auth: "oauth"`, and
// its header resolver accepts those headers; an entry whose header names an
// unset variable keeps OAuth off, because the resolver refuses that header
// (D-08-04). The entry beside a clean header is also in
// `features/mcp-server/configuration.feature`; the adapter's own reading of
// the stored choices and of the unset header is only here.
//
// D-PO5-02: the adapter's own resolver runs the command that this extension
// writes for a field with a secret, in the shell of this system, and gets the
// value byte for byte. For a secret that is gone it throws, and its text names
// neither the secret nor what the command holds.
//
// pi-mcp-adapter is an optional peer. The test imports its compiled
// `dist/config.js`, `dist/utils.js` and `dist/mcp-auth-fetch.js` in
// place from the suite version that `scripts/install-test-peers.mjs`
// installs, through pi-mcp-adapter-peer.ts. A missing or wrong-version adapter
// fails every case.

import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { stampServers } from "../../extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts";
import { secretFieldCommand } from "../../extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts";
import { adapterFieldEncoder } from "../../extensions/pi-claude-marketplace/bridges/mcp/substitute.ts";
import {
  createInstallOperation,
  createUninstallOperation,
} from "../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createCompletionCache } from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { withHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { makeCtx, seedMcpPlugin } from "./mcp-plugin-seed.ts";
import { findPiMcpAdapterPackage, loadPiMcpAdapterModule } from "./pi-mcp-adapter-peer.ts";

import type { SecretField } from "../../extensions/pi-claude-marketplace/domain/secret-field.ts";
import type {
  PiMcpAdapterAuthFetch,
  PiMcpAdapterConfig,
  PiMcpAdapterUtils,
} from "./pi-mcp-adapter-peer.ts";

interface AdapterModules {
  readonly config: PiMcpAdapterConfig;
  readonly utils: PiMcpAdapterUtils;
  readonly authFetch: PiMcpAdapterAuthFetch;
}

async function loadAdapterModules(): Promise<AdapterModules> {
  const peer = await findPiMcpAdapterPackage();
  return {
    config: await loadPiMcpAdapterModule<PiMcpAdapterConfig>(peer, "config"),
    utils: await loadPiMcpAdapterModule<PiMcpAdapterUtils>(peer, "utils"),
    authFetch: await loadPiMcpAdapterModule<PiMcpAdapterAuthFetch>(peer, "mcp-auth-fetch"),
  };
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringRecord(value: unknown): value is Readonly<Record<string, string>> {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === "string");
}

/** The entry `stampServers` writes for one sse server holding `headers`, staged with no variable set. */
function stampedSseEntry(headers: Readonly<Record<string, string>>): unknown {
  return stampServers({
    servers: { srv: { type: "sse", url: "https://mcp.example.test/sse", headers } },
    pluginName: "hello",
    marketplaceName: "mp",
    substitution: {
      pluginRoot: "/plugin/root",
      pluginData: "/plugin/data",
      projectDir: undefined,
      env: {},
      options: undefined,
    },
    encoder: adapterFieldEncoder(new Map(), () => assert.fail("no value here names a secret")),
    previous: {},
    keptOverrides: {},
  }).stamped.srv;
}

// The titles say what is special about a value and never show it (D-PO1-09).
const SECRET_VALUES: readonly { readonly title: string; readonly value: string }[] = [
  { title: "quotes of both kinds", value: `it's "quoted"` },
  { title: "the name of a shell variable", value: "a$HOME" },
  { title: "a command substitution", value: "a$(id)" },
  { title: "backquotes", value: "a`id`" },
  { title: "the name of a cmd.exe variable", value: "a%PATH%" },
  { title: "an exclamation mark in front", value: "!x" },
  { title: "two spaces inside", value: "a  b" },
  { title: "a backslash at its end", value: "a\\" },
  { title: "characters outside ASCII", value: "é漢" },
  { title: "60,000 characters", value: "a".repeat(60_000) },
];

/** The command for a header that holds `Bearer ` and the secret `token` of the file. */
function bearerCommand(secretsFile: string, parts: SecretField["parts"]): string {
  return secretFieldCommand({
    plugin: "demo@/marketplaces/mp",
    secretsFile,
    configFile: path.join(path.dirname(secretsFile), "claude-plugins.json"),
    fieldClass: "remote",
    parts,
  });
}

async function writeSecret(secretsFile: string, options: Readonly<Record<string, string>>) {
  const pluginSecrets = { "demo@/marketplaces/mp": { marketplace: "mp", options } };
  await mkdir(path.dirname(secretsFile), { recursive: true });
  await writeFile(secretsFile, JSON.stringify({ pluginSecrets }), { mode: 0o600 });
}

for (const { title, value } of SECRET_VALUES) {
  test(`D-PO5-02: pi-mcp-adapter gets a secret with ${title} as it was saved`, async () => {
    const adapter = await loadAdapterModules();
    await withHermeticEnvironment("mcp-adapter-secret-conformance-", async ({ cwd }) => {
      // arrange
      const secretsFile = locationsFor("user", cwd).secretsJsonPath;
      await writeSecret(secretsFile, { token: value });
      const secret = { kind: "secret", key: "token" } as const;
      const alone = bearerCommand(secretsFile, [secret]);
      const behind = bearerCommand(secretsFile, [{ kind: "text", text: "Bearer " }, secret]);

      // act
      const aloneText = adapter.utils.resolveCommandSecret(alone, "header");
      const behindText = adapter.utils.resolveCommandSecret(behind, "header");

      // assert
      assert.deepStrictEqual([aloneText === value, behindText === `Bearer ${value}`], [true, true]);
    });
  });
}

test("D-PO5-02: pi-mcp-adapter refuses a header whose secret is gone, with a text that names no secret and no argument", async () => {
  const adapter = await loadAdapterModules();
  await withHermeticEnvironment("mcp-adapter-secret-conformance-", async ({ cwd }) => {
    // arrange
    const secretsFile = locationsFor("user", cwd).secretsJsonPath;
    await writeSecret(secretsFile, { other: "dummy-value-7" });
    const command = bearerCommand(secretsFile, [
      { kind: "text", text: "Bearer " },
      { kind: "secret", key: "token" },
    ]);

    // act & assert
    assert.throws(() => adapter.utils.resolveCommandSecret(command, 'header "Authorization"'), {
      name: "Error",
      message: 'Failed to resolve header "Authorization": command exited with code 1',
    });
  });
});

test("AVAR-03: pi-mcp-adapter reads a plugin's header text with an exclamation mark in front as that text", async () => {
  const adapter = await loadAdapterModules();
  // arrange
  const entry = stampedSseEntry({ "X-Mark": "!x" });
  assert.ok(isRecord(entry));
  assert.deepStrictEqual(entry.headers, { "X-Mark": "!!x" });

  // act
  const resolved = adapter.utils.resolveCommandSecret("!!x", "header");

  // assert
  assert.strictEqual(resolved, "!x");
});

test("D-08-02: pi-mcp-adapter loads a user file holding a stored server choice as the user's own servers only", async () => {
  const adapter = await loadAdapterModules();
  await withHermeticEnvironment("mcp-adapter-entry-conformance-", async ({ cwd }) => {
    // arrange
    await seedMcpPlugin(cwd, ["user"]);
    const adapterPath = locationsFor("user", cwd).mcpAdapterJsonPath;
    await mkdir(path.dirname(adapterPath), { recursive: true });
    await writeFile(adapterPath, '{ "mcpServers": { "mine": { "command": "my-server" } } }\n');
    const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
    const completionCache = createCompletionCache();
    const request = { scope: "user", cwd, marketplace: "mp", plugin: "hello" } as const;
    await createInstallOperation(
      hooksRouting,
      completionCache,
    )({ ...makeCtx().session, ...request });
    const installed = JSON.parse(await readFile(adapterPath, "utf8")) as {
      readonly mcpServers: Record<string, Record<string, unknown>>;
    };
    installed.mcpServers.plugin_hello_srv_ = {
      ...installed.mcpServers.plugin_hello_srv_,
      disabled: true,
      openUi: true,
    };
    await writeFile(adapterPath, JSON.stringify(installed, null, 2));

    // act
    await createUninstallOperation(
      hooksRouting,
      completionCache,
    )({ ...makeCtx().session, ...request });
    const uninstalled: unknown = JSON.parse(await readFile(adapterPath, "utf8"));
    const loaded = adapter.config.loadMcpConfig(undefined, cwd);

    // assert
    assert.deepStrictEqual(uninstalled, {
      mcpServers: { mine: { command: "my-server" } },
      _piClaudeMarketplace: {
        serverChoices: {
          plugin_hello_srv_: {
            plugin: "hello",
            marketplace: "mp",
            fields: { disabled: true, openUi: true },
          },
        },
      },
    });
    assert.deepStrictEqual(loaded.mcpServers, { mine: { command: "my-server" } });
  });
});

test("D-08-04: pi-mcp-adapter keeps OAuth for the entry written beside a clean non-Authorization header and resolves that header", async () => {
  const adapter = await loadAdapterModules();
  // arrange
  const entry = stampedSseEntry({ "X-Team": "core" });
  assert.ok(isRecord(entry));
  const { headers } = entry;
  assert.ok(isStringRecord(headers));

  // act
  const supportsOAuth = adapter.utils.supportsOAuth(entry);
  const resolvedHeaders = adapter.authFetch.resolveOAuthHeaders(headers);

  // assert
  assert.deepStrictEqual(
    { auth: entry.auth, headers },
    { auth: "oauth", headers: { "X-Team": "core" } },
  );
  assert.strictEqual(supportsOAuth, true);
  assert.deepStrictEqual([...resolvedHeaders], [["x-team", "core"]]);
});

test("D-08-04: pi-mcp-adapter keeps OAuth off for the entry written beside a header naming an unset variable, whose header OAuth mode refuses", async () => {
  const adapter = await loadAdapterModules();
  // arrange
  const entry = stampedSseEntry({ "X-Org": "${PI_CM_UNSET_IN_CONFORMANCE}" });
  assert.ok(isRecord(entry));
  const { headers } = entry;
  assert.ok(isStringRecord(headers));

  // act
  const supportsOAuth = adapter.utils.supportsOAuth(entry);

  // assert
  assert.deepStrictEqual(
    { hasAuth: Object.hasOwn(entry, "auth"), headers },
    { hasAuth: false, headers: { "X-Org": "${PI_CM_UNSET_IN_CONFORMANCE}" } },
  );
  assert.strictEqual(supportsOAuth, false);
  assert.throws(() => adapter.authFetch.resolveOAuthHeaders(headers), TypeError);
});
