import { LIST_CONTEXT, type ListMsg } from "./list.messaging.ts";

import type { CommandContext } from "../../shared/notify-context.ts";

/**
 * SROW-02: the search label over `list`'s own row policies, so a search row
 * shows the reasons and markers that `list` shows for the same plugin.
 */
export const SEARCH_CONTEXT = {
  Messaging: { label: "Plugin search" },
  rowPolicies: LIST_CONTEXT.rowPolicies,
} as const satisfies CommandContext<ListMsg["status"]>;
