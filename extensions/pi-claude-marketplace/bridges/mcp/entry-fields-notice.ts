// bridges/mcp/entry-fields-notice.ts
//
// D-PO5-03: the notices about the fields of the user that a server lost when it
// moved from `mcp-adapter.json` into pi-mcp-adapter's memory. The stage and the
// option sync both build them here, from what `withoutMemoryServers` dropped.

import type { McpEntryFieldsDroppedNotice } from "../../shared/notification-types.ts";

/** One notice for each server key of `dropped`, in the order of the map. */
export function entryFieldsDroppedNotices(
  { scope, plugin }: Pick<McpEntryFieldsDroppedNotice, "scope" | "plugin">,
  dropped: ReadonlyMap<string, readonly string[]>,
): readonly McpEntryFieldsDroppedNotice[] {
  return [...dropped].map(([server, fields]) => ({
    kind: "entry-fields-dropped",
    scope,
    file: "mcp-adapter.json",
    plugin,
    server,
    fields,
  }));
}
