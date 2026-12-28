// orchestrators/secret-values.ts
//
// D-PO5-06: the secrets that an MCP server of this session can hold. A server
// that fails can print its secret into the result of a tool, so the handler of
// `tool_result` has to know the texts to look for.
//
// Each call reads the user's files again. A server keeps the text that it started
// with, so every secret that a call gave counts until the extension loads again:
// also one that the user replaced or removed.
//
// Every text of the secrets file counts, whatever the install records say. So a
// `state.json` that cannot be read, or that another release wrote, keeps no secret
// of that file from this module. A secret can also stand in `claude-plugins.json`
// (D-PO4-02), and there the record of its plugin says which value is one, by the
// rule of `isServerSecret`. A disabled plugin counts too. Whose saved values a
// plugin gets is the rule of `optionOwnerOf` (D-PO-06). When the records of a scope
// cannot be read, or one of them is broken, pi-mcp-adapter still starts the entries
// of its file. The command in such an entry names the secret that the server gets
// (D-PO5-02), so these commands count beside the records. A command also names the
// two files that it reads. They are other files than the user's of now when the
// user's folder moved to a project's `.pi` folder, because a load changes no entry
// there (D-SI-01).
//
// While the secrets file cannot be read, nobody knows what a server got from it
// before, so the answer says that. A user without the file has no secret in it.
//
// A server gets a secret with each `${NAME}` in it filled (D-PO1-05), by one rule
// for its address and headers and by another one for its other fields. So the
// saved text and both filled ones count.
//
// NFR-2: nothing here rejects because of a file. No debug line holds a value or a
// path (D-PO1-09).

import { readFile } from "node:fs/promises";

import { ADAPTER_SERVER_KEYS, readMcpConfigDoc } from "../bridges/mcp/adapter-doc.ts";
import { secretFieldOf } from "../bridges/mcp/secret-command.ts";
import { fillOptionValue, isServerSecret } from "../domain/claude-mcp-variables.ts";
import { isJsonObject, savedSecretIn, secretTextsIn } from "../domain/option-stores.ts";
import { resolveOptions } from "../domain/user-config.ts";
import { locationsFor } from "../persistence/locations.ts";
import { optionOwnerOf } from "../persistence/option-owner.ts";
import { recordedOptionsOf } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { SCOPES } from "../shared/types.ts";

import { recordedPlugins } from "./skill-hooks.ts";

import type { McpConfigDoc } from "../bridges/mcp/adapter-doc.ts";
import type { ClaudeEnv } from "../domain/claude-mcp-variables.ts";
import type { SecretField } from "../domain/secret-field.ts";
import type { ScopedLocations } from "../persistence/locations.ts";
import type { readSavedOptions, SavedOptions } from "../persistence/saved-options.ts";
import type { loadSecretsFile } from "../persistence/secrets-io.ts";
import type { ExtensionState, loadState, PluginInstallRecord } from "../persistence/state-io.ts";
import type { Scope } from "../shared/types.ts";
import type { projectScopeLoads } from "./scope-roots.ts";

/** What the holder reads. */
export interface SecretValuesDependencies {
  /** The state reader, which writes nothing. */
  readonly loadState: typeof loadState;
  /** The reader of the user's saved option values. */
  readonly readSavedOptions: typeof readSavedOptions;
  /** The reader of the user's secrets file. */
  readonly loadSecretsFile: typeof loadSecretsFile;
  /** Whether the project scope of a working directory counts. */
  readonly projectScopeLoads: typeof projectScopeLoads;
  /** The variables that fill a `${NAME}` in a secret. */
  readonly env: ClaudeEnv;
}

/** Every secret that a server can hold, or that the user's secrets file cannot be read. */
export type KnownSecrets =
  | { readonly kind: "known"; readonly secrets: ReadonlySet<string> }
  | { readonly kind: "unreadable" };

/** The known secrets, for one load of the extension. */
export interface SecretValues {
  /**
   * The secrets that a server of the session can hold: those of the user's files
   * now, and those of the earlier calls.
   */
  readonly known: (cwd: string, projectTrusted: boolean) => Promise<KnownSecrets>;
}

/** The secrets of the plugins that `state` records, as their servers get them. */
function secretsOfRecords(state: ExtensionState, saved: SavedOptions): readonly string[] {
  return recordedPlugins<PluginInstallRecord>(state).flatMap(({ pluginId, plugin, origin }) => {
    const options = recordedOptionsOf(plugin, saved.of(optionOwnerOf(pluginId, origin)));
    return [...options.values]
      .filter(([key]) => isServerSecret(options, key))
      .map(([, secret]) => secret);
  });
}

/** The commands that print a secret in the entries of `file`. */
function secretFieldsIn(file: McpConfigDoc): readonly SecretField[] {
  return [...file.serverMaps.values()]
    .flatMap((servers) => Object.values(servers))
    .flatMap((entry) => (isJsonObject(entry) ? [entry.env, entry.headers] : []))
    .flatMap((values) => (isJsonObject(values) ? Object.values(values) : []))
    .flatMap((value) => secretFieldOf(value) ?? []);
}

/** The text of `file`, or nothing. The error goes nowhere, because it can end up in a log. */
async function storeText(file: string): Promise<string | undefined> {
  return readFile(file, "utf8").catch(() => undefined);
}

/** The secrets that the command of `field` prints. */
async function secretsOfField(
  field: SecretField,
  user: ScopedLocations,
  saved: SavedOptions,
): Promise<readonly string[]> {
  const { plugin, secretsFile, configFile } = field;
  const keys = field.parts.flatMap((part) => (part.kind === "secret" ? [part.key] : []));
  if (secretsFile === user.secretsJsonPath && configFile === user.baseConfigJsonPath) {
    const { values } = resolveOptions(
      undefined,
      saved.of({ id: plugin, key: plugin, marketplace: "" }),
    );
    return keys.flatMap((key) => values.get(key) ?? []);
  }

  const [secrets, config] = await Promise.all([storeText(secretsFile), storeText(configFile)]);
  return keys.flatMap((key) => savedSecretIn({ secrets, config }, plugin, key) ?? []);
}

function logUnread(what: string, error: unknown): void {
  const kind = error instanceof Error ? error.name : typeof error;
  hookDebugLog(`secrets of tool results: ${what} can't be read: ${kind}`, "mcp");
}

/** Makes the holder of one load of the extension. It reads nothing here. */
export function createSecretValues(deps: SecretValuesDependencies): SecretValues {
  const seen = new Set<string>();

  /** The secrets that `read` gives, or none and a debug line when it fails. */
  async function readable(
    what: string,
    read: () => Promise<readonly string[]>,
  ): Promise<readonly string[]> {
    try {
      return await read();
    } catch (error) {
      logUnread(what, error);
      return [];
    }
  }

  /** The scopes that count. A project that nobody can judge counts, because it only adds secrets. */
  async function countedScopes(cwd: string, projectTrusted: boolean): Promise<readonly Scope[]> {
    try {
      return (await deps.projectScopeLoads(cwd, projectTrusted)) ? SCOPES : ["user"];
    } catch (error) {
      logUnread("whether the project loads", error);
      return SCOPES;
    }
  }

  async function secretsOfScope(
    scope: Scope,
    cwd: string,
    user: ScopedLocations,
    saved: SavedOptions,
  ): Promise<readonly string[]> {
    const { extensionRoot, mcpAdapterJsonPath } = locationsFor(scope, cwd);
    const sources = await Promise.all([
      readable(`the ${scope} scope`, async () =>
        secretsOfRecords(await deps.loadState(extensionRoot), saved),
      ),
      // pi-mcp-adapter cannot start a server from a file that fails here either.
      readable(`the mcp-adapter.json of the ${scope} scope`, async () => {
        const file = await readMcpConfigDoc(mcpAdapterJsonPath, ADAPTER_SERVER_KEYS);
        const secrets = secretFieldsIn(file).map((field) => secretsOfField(field, user, saved));
        return (await Promise.all(secrets)).flat();
      }),
    ]);
    return sources.flat();
  }

  return {
    known: async (cwd, projectTrusted) => {
      const user = locationsFor("user", cwd);
      const [scopes, saved, secretsFile] = await Promise.all([
        countedScopes(cwd, projectTrusted),
        deps.readSavedOptions(user),
        deps.loadSecretsFile(user),
      ]);
      const ofScopes = await Promise.all(
        scopes.map((scope) => secretsOfScope(scope, cwd, user, saved)),
      );
      const ofFile = secretTextsIn(secretsFile);
      for (const secret of [...ofScopes.flat(), ...(ofFile ?? [])]) {
        seen.add(secret);
        seen.add(fillOptionValue(secret, deps.env, ["plain"]));
        seen.add(fillOptionValue(secret, deps.env, ["remote"]));
      }

      return ofFile === undefined
        ? { kind: "unreadable" }
        : { kind: "known", secrets: new Set(seen) };
    },
  };
}
