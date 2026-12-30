// bridges/mcp/runtime-definition.ts
//
// D-PO5-03: builds the definition of each server that pi-mcp-adapter runs from
// its memory. It is the entry that `adapter-entry.ts` would stage, with every
// option value, the secrets among them, as text, because no file and no process
// variable may hold a secret. So a definition must never be written to a file,
// to a debug line, or to a session entry.
//
// The user's choices for the server, such as `disabled`, come from the store of
// `mcp-adapter.json` (D-08-02). The marker of an entry has no use here.

import { stampServers } from "./adapter-entry.ts";
import { CLAUDE_MARKETPLACE_MARKER_KEY } from "./marker.ts";
import { RUNTIME_FIELD_ENCODER } from "./substitute.ts";

import type { McpSubstitutionContext } from "./substitute.ts";

/** The servers of one plugin that run from memory, and what their definitions are built from. */
export interface RuntimeDefinitionInput {
  readonly plugin: string;
  readonly marketplace: string;
  /**
   * The options are the ones of the record, with no variable name inside a
   * value filled: the encoding fills it, once (D-PO1-05).
   */
  readonly substitution: McpSubstitutionContext;
  /** The declared servers by their key (ANAME-01). */
  readonly servers: Readonly<Record<string, unknown>>;
  /** The user's stored choices by key, as `storedChoicesFor` gives them. */
  readonly choices: Readonly<Record<string, unknown>>;
  readonly description: string | undefined;
  /**
   * A tool name that no server has. A call of it can wake a server and never
   * run a tool. A new name for each load also gives the definition a new hash
   * in pi-mcp-adapter's cache file, which so tells nothing about the secret.
   */
  readonly unusedTool: string;
}

// pi-mcp-adapter ignores a value that is no list, so such a value gives way.
function excludedTools(stored: unknown, unusedTool: string): readonly unknown[] {
  return [...(Array.isArray(stored) ? (stored as readonly unknown[]) : []), unusedTool];
}

/** D-PO5-03: the definition of each server, by its key. */
export function runtimeDefinitions(
  input: RuntimeDefinitionInput,
): ReadonlyMap<string, Readonly<Record<string, unknown>>> {
  const { stamped } = stampServers({
    servers: input.servers,
    pluginName: input.plugin,
    marketplaceName: input.marketplace,
    substitution: input.substitution,
    encoder: RUNTIME_FIELD_ENCODER,
    previous: input.choices,
    keptOverrides: {},
    description: input.description,
  });
  return new Map(
    Object.entries(stamped).map(([key, entry]) => {
      const fields = Object.entries(entry as Readonly<Record<string, unknown>>);
      const definition = Object.fromEntries(
        fields.filter(([field]) => field !== CLAUDE_MARKETPLACE_MARKER_KEY),
      );
      return [
        key,
        { ...definition, excludeTools: excludedTools(definition.excludeTools, input.unusedTool) },
      ] as const;
    }),
  );
}
