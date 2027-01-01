/**
 * @fileoverview Steps about MCP configuration: the MCP servers published
 * plugins declare, the `mcp-adapter.json` a user keeps in a scope, which a
 * step can also block with a directory of the same name or make read-only
 * after an install wrote it, the user's approval of project MCP servers, and a
 * legacy `mcp.json` as release 0.19.2 wrote it, either as a given text or
 * holding an installed plugin's servers beside the user's own. One step reads
 * the whole text of a scope's `mcp.json` or `mcp-adapter.json`, and one shows
 * that such a file does not exist.
 */

import assert from "node:assert/strict";
import { chmod, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { Given, Then } from "@cucumber/cucumber";

import { jsonObject } from "../lib/earlier-version-state.ts";
import { isPlainObject } from "../lib/field-rows.ts";
import {
  allowProjectServersForUser,
  declarePublishedMcpServer,
  legacyMcpServers,
  writeCommentedMcpConfig,
  writeLegacyMcpConfig,
} from "../lib/mcp-configuration.ts";
import { expandTokens, MCP_ADAPTER_WRITE_ERROR_TOKEN, projectTokens } from "../lib/run-tokens.ts";
import { writeScenarioFile } from "../lib/scenario-file.ts";

import type { ScenarioWorld } from "../support/world.ts";

// The MCP configuration files of a scope a scenario can read whole.
const MCP_CONFIG_FILES: ReadonlySet<string> = new Set(["mcp.json", "mcp-adapter.json"]);

// The command of the user's own server in a legacy `mcp.json`. No sandbox
// provides it, so the server never starts.
const USERS_OWN_COMMAND = "pi-features-users-own-mcp-server";

function mcpAdapterFile(world: ScenarioWorld, scope: string): string {
  return path.join(world.scopeRoot(scope), "mcp-adapter.json");
}

// A scope's mcp.json, the text a step writes there with run tokens expanded,
// and the names of the servers in that text that carry the extension's marker.
function mcpJsonText(
  world: ScenarioWorld,
  scope: string,
  text: string,
): { readonly file: string; readonly expanded: string; readonly markedNames: string[] } {
  const file = path.join(world.scopeRoot(scope), "mcp.json");
  const expanded = expandTokens(text, world.tokens);
  const doc: unknown = JSON.parse(expanded);
  const servers: unknown = isPlainObject(doc) ? Reflect.get(doc, "mcpServers") : undefined;
  assert.ok(isPlainObject(servers), `the text for ${file} holds no mcpServers object`);
  const markedNames = Object.keys(servers).filter((name) => {
    const entry: unknown = Reflect.get(servers, name);
    return isPlainObject(entry) && "_piClaudeMarketplace" in entry;
  });
  return { file, expanded, markedNames };
}

// The marked entries of `servers` grouped by the `<plugin>@<marketplace>` their
// marker names, each group in file order.
function markedEntriesByPlugin(
  servers: Readonly<Record<string, unknown>>,
  markedNames: readonly string[],
): Map<string, Record<string, unknown>> {
  const byPlugin = new Map<string, Record<string, unknown>>();
  for (const name of markedNames) {
    const entry = jsonObject(Reflect.get(servers, name), name);
    const marker = jsonObject(entry._piClaudeMarketplace, `the marker of ${name}`);
    const pluginId = `${String(marker.plugin)}@${String(marker.marketplace)}`;
    const entries = byPlugin.get(pluginId) ?? {};
    entries[name] = entry;
    byPlugin.set(pluginId, entries);
  }

  return byPlugin;
}

// The one `CLAUDE_PLUGIN_ROOT` that the stdio entries of `pluginId` name.
// Release 0.19.2 put env only on a stdio entry, so a remote entry names no
// root, and a plugin with only remote entries takes the writer step instead.
function pluginRootOf(entries: Readonly<Record<string, unknown>>, pluginId: string): string {
  const roots = new Set(
    Object.values(entries)
      .filter(
        (entry): entry is object =>
          isPlainObject(entry) && typeof Reflect.get(entry, "command") === "string",
      )
      .map((entry): unknown => {
        const env: unknown = Reflect.get(entry, "env");
        return isPlainObject(env) ? Reflect.get(env, "CLAUDE_PLUGIN_ROOT") : undefined;
      }),
  );
  const [root, ...others]: unknown[] = [...roots];
  assert.ok(
    typeof root === "string" && others.length === 0,
    `the stdio entries of ${pluginId} name no one plugin root (a plugin with only remote servers needs the writer step)`,
  );
  return root;
}

Given(
  "the published plugin {string} of the marketplace {string} declares the mcp server {string}",
  async function (this: ScenarioWorld, plugin: string, name: string, server: string) {
    await declarePublishedMcpServer(this.requirePublished(name), plugin, server);
  },
);

Given(
  "the mcp-adapter.json file of the {word} scope holds a comment",
  async function (this: ScenarioWorld, scope: string) {
    const file = mcpAdapterFile(this, scope);
    await writeCommentedMcpConfig(file);
    this.onRelease(() => rm(file, { force: true }));
    assert.match(await readFile(file, "utf8"), /^\/\/ /u);
  },
);

// D-CF1-07: approving project MCP servers is a precondition of its own,
// never part of the default profile. pi-mcp-adapter reads the setting from
// the user-global `<agent dir>/mcp-adapter.json` when a session starts, so
// the step comes before the profile Pi starts.
Given(
  "pi-mcp-adapter allows project mcp servers for the user",
  async function (this: ScenarioWorld) {
    await allowProjectServersForUser(this);
  },
);

// A directory in place of the file fails an install in its mcp phase, after
// the skills phase has committed, so the install must roll the skills back;
// it fails an update before the update swaps versions. Reading a directory
// fails with EISDIR whatever its mode, so a run as root fails the same way.
Given(
  "a directory blocks the mcp-adapter.json file of the {word} scope",
  async function (this: ScenarioWorld, scope: string) {
    const file = mcpAdapterFile(this, scope);
    await mkdir(path.dirname(file), { recursive: true });
    // Not recursive, so a file already there fails the step.
    await mkdir(file);
    this.onRelease(() => rm(file, { recursive: true, force: true }));
    const error = await readFile(file).then(
      () => assert.fail(`reading ${file} did not fail`),
      (reason: unknown) => reason as NodeJS.ErrnoException,
    );
    assert.deepStrictEqual([error.code, error.syscall], ["EISDIR", "read"]);
    this.recordErrorMessage("{mcp-adapter.json read error}", error.message);
  },
);

// The configuration remains readable during update preparation. Its parent becomes
// read-only before the command, so the atomic replacement fails during commit.
Given(
  "the {word} scope directory that holds mcp-adapter.json is read-only",
  async function (this: ScenarioWorld, scope: string) {
    const file = mcpAdapterFile(this, scope);
    const root = path.dirname(file);
    await writeCommentedMcpConfig(file);
    this.onRelease(() => rm(file, { force: true }));
    await chmod(root, 0o555);
    this.onRelease(() => chmod(root, 0o755));
    assert.strictEqual((await stat(root)).mode & 0o777, 0o555);
    assert.match(await readFile(file, "utf8"), /^\/\/ /u);
  },
);

// D-PG10-25 / NFR-2: the hold-back writes mcp-adapter.json through a numbered
// temporary file in the same directory, so a read-only directory fails the
// write. The step makes the same open, which shows that the mode holds, so a
// run as root fails here instead of passing for the wrong reason.
Given(
  "the {word} scope directory that holds the mcp-adapter.json the install wrote is read-only",
  async function (this: ScenarioWorld, scope: string) {
    const file = mcpAdapterFile(this, scope);
    const root = path.dirname(file);
    assert.ok((await stat(file)).isFile(), `${file} is not a regular file`);
    await chmod(root, 0o555);
    this.onRelease(() => chmod(root, 0o755));
    assert.strictEqual((await stat(root)).mode & 0o777, 0o555);
    const error = await writeFile(`${file}.1`, "").then(
      () => assert.fail(`writing beside ${file} did not fail`),
      (reason: unknown) => reason as NodeJS.ErrnoException,
    );
    assert.deepStrictEqual([error.code, error.syscall], ["EACCES", "open"]);
    this.recordErrorMessage(MCP_ADAPTER_WRITE_ERROR_TOKEN, error.message);
  },
);

Given(
  "the directory that blocks the mcp-adapter.json file of the {word} scope is removed",
  async function (this: ScenarioWorld, scope: string) {
    const file = mcpAdapterFile(this, scope);
    await rm(file, { recursive: true });
    await assert.rejects(stat(file), { code: "ENOENT" });
  },
);

// D-BG-13: a scope's mcp.json as release 0.19.2 left it, holding the marked
// entries of a plugin that the scope may not record. It stands for what an
// earlier release left, which only `reset` removes (RMV-03). The text must be
// what that release wrote: its two-space form, and the marked entries of each
// plugin exactly as it built them from the servers the plugin at the entries'
// `CLAUDE_PLUGIN_ROOT` declares now. The file must not exist yet.
Given(
  "the mcp.json file of the {word} scope holds this text, as release 0.19.2 wrote it:",
  async function (this: ScenarioWorld, scope: string, text: string) {
    const { file, expanded, markedNames } = mcpJsonText(this, scope, text);
    assert.notDeepStrictEqual(markedNames, [], `the text for ${file} holds no marked server`);
    assert.strictEqual(expanded, `${JSON.stringify(JSON.parse(expanded), null, 2)}\n`);
    const servers = jsonObject(
      Reflect.get(jsonObject(JSON.parse(expanded), file), "mcpServers"),
      file,
    );
    const groups = [...markedEntriesByPlugin(servers, markedNames)];
    const released = await Promise.all(
      groups.map(([pluginId, entries]) =>
        legacyMcpServers({
          scopeRoot: this.scopeRoot(scope),
          pluginId,
          pluginRoot: pluginRootOf(entries, pluginId),
        }),
      ),
    );
    assert.deepStrictEqual(
      groups.map(([, entries]) => JSON.stringify(entries, null, 2)),
      released.map((entries) => JSON.stringify(entries, null, 2)),
    );

    await mkdir(path.dirname(file), { recursive: true });
    await writeScenarioFile(this, file, expanded);
  },
);

Given(
  "the user adds a comment to mcp.json in the {word} scope",
  async function (this: ScenarioWorld, scope: string) {
    const file = path.join(this.scopeRoot(scope), "mcp.json");
    const commented = "// Servers shared with other tools\n" + (await readFile(file, "utf8"));
    await writeFile(file, commented);
    assert.strictEqual(await readFile(file, "utf8"), commented);
  },
);

// D-BG-13: release 0.19.2 kept the user's own servers and the plugin's marked
// ones in one `mcp.json`. The file stands for what an earlier release left,
// which only `reset` removes (RMV-03).
Given(
  "the mcp.json file of the {word} scope holds the servers of the plugin {string} as release 0.19.2 wrote them, beside the user's own server {string}",
  async function (this: ScenarioWorld, scope: string, pluginId: string, name: string) {
    const scopeRoot = this.scopeRoot(scope);
    const written = await writeLegacyMcpConfig({
      scopeRoot,
      pluginId,
      userServer: { name, command: USERS_OWN_COMMAND },
    });
    const file = path.join(scopeRoot, "mcp.json");
    const servers: unknown = Reflect.get(JSON.parse(await readFile(file, "utf8")), "mcpServers");
    assert.deepStrictEqual(servers, written.mcpServers);
    assert.ok(isPlainObject(servers), `${file} holds no servers`);
    const marked = Object.entries(servers).filter(
      ([, entry]) => isPlainObject(entry) && Object.hasOwn(entry, "_piClaudeMarketplace"),
    );
    assert.deepStrictEqual(Reflect.get(servers, name), { command: USERS_OWN_COMMAND });
    assert.notDeepStrictEqual(marked, [], `${file} holds no server of ${pluginId}`);
  },
);

Then(
  "the mcp configuration file {string} of the {word} scope holds this text:",
  async function (this: ScenarioWorld, fileName: string, scope: string, text: string) {
    assert.ok(MCP_CONFIG_FILES.has(fileName), `${fileName} is not an mcp configuration file`);
    const file = path.join(this.scopeRoot(scope), fileName);
    const content = await readFile(file, "utf8");
    assert.strictEqual(projectTokens("text", content, this.tokens), text);
  },
);

Then(
  "the mcp configuration file {string} of the {word} scope does not exist",
  async function (this: ScenarioWorld, fileName: string, scope: string) {
    assert.ok(MCP_CONFIG_FILES.has(fileName), `${fileName} is not an mcp configuration file`);
    const file = path.join(this.scopeRoot(scope), fileName);
    await assert.rejects(stat(file), { code: "ENOENT" }, `${file} exists`);
  },
);
