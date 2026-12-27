// bridges/mcp/option-blocked-notice.ts
//
// D-PO1-05: the notice of a plugin server that its options hold back. The
// stage and `/claude:plugin configure` both build it here. It says which of
// its keys the plugin does not declare, because the user cannot save those with
// `configure` (D-PO1-07), which are a secret only because their value stands in
// the secrets file, because a save ends that (D-PO4-02), and which files of the
// user cannot be read, because `configure` saves nothing until the user corrects
// them (D-PO4-02).

import { undeclaredKeysOf } from "../../domain/user-config.ts";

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
  const undeclared = undeclaredKeysOf(block.keys, options);
  const resavable = block.keys.filter((key) => options.fileSecrets?.has(key) === true);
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
    ...(resavable.length === 0 ? {} : { resavable }),
    ...(options.unread === undefined ? {} : { unread: options.unread }),
  };
}
