// bridges/mcp/option-blocked-notice.ts
//
// D-PO1-05: the notice of a plugin server that its options hold back. The
// stage and `/claude:plugin configure` both build it here. It says which of
// its keys the plugin does not declare, because the user cannot save those with
// `configure` (D-PO1-07). It does not say which are sensitive: they have the
// reason `secret`, which names no other key (D-PO4-04).

import { unsavableOptionsOf } from "../../domain/user-config.ts";

import type { McpOptionBlock } from "../../domain/claude-mcp-variables.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";
import type { McpOptionBlockedNotice } from "../../shared/notification-types.ts";

/** The server of a notice, by the name that the plugin declares. */
export type OptionBlockedSubject = Pick<
  McpOptionBlockedNotice,
  "scope" | "plugin" | "marketplace" | "server"
>;

/** The notice of the server that `block` holds back. */
export function optionBlockedNotice(
  { scope, plugin, marketplace, server }: OptionBlockedSubject,
  block: McpOptionBlock,
  options: ResolvedOptions,
): McpOptionBlockedNotice {
  const { undeclared } = unsavableOptionsOf(block.keys, options);
  return {
    kind: "option-blocked",
    scope,
    file: "mcp-adapter.json",
    plugin,
    marketplace,
    server,
    names: block.keys,
    reason: block.reason,
    ...(undeclared.length === 0 ? {} : { undeclared }),
  };
}
