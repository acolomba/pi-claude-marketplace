// orchestrators/secret-values.ts
//
// D-PO5-06: the secrets that an MCP server of this session can hold. A server
// that fails can print its secret into the result of a tool, so the handler of
// `tool_result` has to know the texts to look for.
//
// Each call reads the install records and the saved values again. A server keeps
// the text that it started with, so every secret that a call gave counts until
// the extension loads again: also one that the user replaced or removed, and one
// of a plugin that is gone. A disabled plugin counts too. Which option is a secret
// for a server is the rule of `isServerSecret`, and whose saved values a plugin
// gets is the rule of `optionOwnerOf` (D-PO-06).
//
// A server gets a secret with each `${NAME}` in it filled (D-PO1-05), by one rule
// for its address and headers and by another one for its other fields. So the
// saved text and both filled ones count.
//
// NFR-2: a scope that cannot be read gives nothing, and the other one still
// does. No debug line holds a value or a path (D-PO1-09).

import { fillOptionValue, isServerSecret } from "../domain/claude-mcp-variables.ts";
import { locationsFor } from "../persistence/locations.ts";
import { optionOwnerOf } from "../persistence/option-owner.ts";
import { recordedOptionsOf } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { SCOPES } from "../shared/types.ts";

import { recordedPlugins } from "./skill-hooks.ts";

import type { ClaudeEnv } from "../domain/claude-mcp-variables.ts";
import type { readSavedOptions, SavedOptions } from "../persistence/saved-options.ts";
import type { ExtensionState, loadState, PluginInstallRecord } from "../persistence/state-io.ts";
import type { Scope } from "../shared/types.ts";
import type { projectScopeLoads } from "./scope-roots.ts";

/** What the holder reads. */
export interface SecretValuesDependencies {
  /** The state reader, which writes nothing. */
  readonly loadState: typeof loadState;
  /** The reader of the user's saved option values. */
  readonly readSavedOptions: typeof readSavedOptions;
  /** Whether the project scope of a working directory counts. */
  readonly projectScopeLoads: typeof projectScopeLoads;
  /** The variables that fill a `${NAME}` in a secret. */
  readonly env: ClaudeEnv;
}

/** The known secrets, for one load of the extension. */
export interface SecretValues {
  /**
   * Every secret that a server of the session can hold: those of the user's
   * files now, and those of the earlier calls. Never rejects.
   */
  readonly known: (cwd: string, projectTrusted: boolean) => Promise<ReadonlySet<string>>;
}

function secretsIn(state: ExtensionState, saved: SavedOptions): readonly string[] {
  return recordedPlugins<PluginInstallRecord>(state).flatMap(({ pluginId, plugin, origin }) => {
    const options = recordedOptionsOf(plugin, saved.of(optionOwnerOf(pluginId, origin)));
    return [...options.values]
      .filter(([key]) => isServerSecret(options, key))
      .map(([, secret]) => secret);
  });
}

/** Makes the holder of one load of the extension. It reads nothing here. */
export function createSecretValues(deps: SecretValuesDependencies): SecretValues {
  const seen = new Set<string>();

  async function secretsOfScope(
    scope: Scope,
    cwd: string,
    projectTrusted: boolean,
    saved: Promise<SavedOptions>,
  ): Promise<readonly string[]> {
    try {
      if (scope === "project" && !(await deps.projectScopeLoads(cwd, projectTrusted))) {
        return [];
      }

      const { extensionRoot } = locationsFor(scope, cwd);
      const [state, store] = await Promise.all([deps.loadState(extensionRoot), saved]);
      return secretsIn(state, store);
    } catch (error) {
      const kind = error instanceof Error ? error.name : typeof error;
      hookDebugLog(`secrets of tool results: the ${scope} scope can't be read: ${kind}`, "mcp");
      return [];
    }
  }

  return {
    known: async (cwd, projectTrusted) => {
      const saved = deps.readSavedOptions(locationsFor("user", cwd));
      const secrets = await Promise.all(
        SCOPES.map((scope) => secretsOfScope(scope, cwd, projectTrusted, saved)),
      );
      for (const secret of secrets.flat()) {
        seen.add(secret);
        seen.add(fillOptionValue(secret, deps.env, ["plain"]));
        seen.add(fillOptionValue(secret, deps.env, ["remote"]));
      }

      return new Set(seen);
    },
  };
}
