// orchestrators/mcp/taken-names.ts
//
// D-PO5-03: what the user hears about a server that runs from memory and was
// not started, because something else has its name. The caller finds who has
// the name. This module reads no file and sees no definition of a server.

import { isPlainObject, markerObjectOf } from "../../bridges/mcp/marker.ts";

import type {
  McpServerNameHolder,
  McpServerNameTakenNotice,
} from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";

/** A plugin's server that is to run from memory. */
export interface WantedServer {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly plugin: string;
  /** The name of the server in pi-mcp-adapter. */
  readonly key: string;
}

/** Who has the name of a server that was not started. */
export type NameHolder =
  /** An entry in the `mcp-adapter.json` of `scope`. */
  | { readonly kind: "entry"; readonly scope: Scope; readonly entry: unknown }
  /** Another server that is to run from memory. */
  | { readonly kind: "server"; readonly server: WantedServer }
  /** pi-mcp-adapter has the name, and no file that this extension reads has it. */
  | { readonly kind: "unknown" };

function isSamePlugin(
  server: WantedServer,
  owner: Pick<WantedServer, "marketplace" | "plugin">,
): boolean {
  return owner.plugin === server.plugin && owner.marketplace === server.marketplace;
}

/** The notice's word for the holder, or `undefined` when the user has nothing to do. */
function nameHolderOf(server: WantedServer, holder: NameHolder): McpServerNameHolder | undefined {
  switch (holder.kind) {
    case "unknown":
      return "other";
    case "server": {
      // The project's server runs in place of the user's one, and `info` says
      // `overridden by project scope`.
      const isReplaced = server.scope === "user" && holder.server.scope === "project";
      return isReplaced && isSamePlugin(server, holder.server) ? undefined : "installation";
    }

    case "entry": {
      const owner = markerObjectOf(holder.entry);
      if (owner !== undefined) {
        // In the scope of the server, the load could not take the entry out of
        // the file, and its own row says so. In the project scope, the entry
        // replaces the user's server, as above.
        const isExpected = holder.scope === server.scope || holder.scope === "project";
        return isExpected && isSamePlugin(server, owner) ? undefined : "installation";
      }

      // The user turned the server off with `disabled`.
      const isOff = isPlainObject(holder.entry) && holder.entry.disabled === true;
      return isOff ? undefined : `${holder.scope}-file`;
    }
  }
}

/** D-PO5-03: the notice on a server whose name is taken, or `undefined` when the user has nothing to do. */
export function takenNameNotice(
  server: WantedServer,
  holder: NameHolder,
): McpServerNameTakenNotice | undefined {
  const nameHolder = nameHolderOf(server, holder);
  if (nameHolder === undefined) {
    return undefined;
  }

  const isInFile = nameHolder === "user-file" || nameHolder === "project-file";
  return {
    kind: "server-name-taken",
    scope: server.scope,
    ...(isInFile ? { file: "mcp-adapter.json" } : {}),
    plugin: server.plugin,
    server: server.key,
    holder: nameHolder,
  };
}
