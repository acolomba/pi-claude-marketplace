import { fileURLToPath } from "node:url";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * A harness extension that stands in for another extension that hears the
 * approval requests of pi-mcp-adapter before the real extension does, because Pi
 * loads it first. It answers each request and leaves the decision to the adapter.
 * After its command it answers none, and it takes the tool's own name out of each
 * request, as a release of the adapter with another form of the request would.
 */
export const MCP_REQUEST_ANSWERER_EXTENSION = fileURLToPath(import.meta.url);
export const MCP_REQUEST_FORM_COMMAND = "change-mcp-request-form";

const REQUEST_CHANNEL = "pi-mcp-adapter:tool-approval-request";

interface ApprovalRequest {
  originalToolName?: unknown;
  readonly claim: (handler: () => "abstain") => boolean;
}

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function mcpRequestAnswerer(pi: ExtensionAPI): void {
  let changesForm = false;
  pi.events.on(REQUEST_CHANNEL, (event) => {
    const request = event as ApprovalRequest;
    if (changesForm) {
      delete request.originalToolName;
    } else {
      request.claim(() => "abstain");
    }
  });
  pi.registerCommand(MCP_REQUEST_FORM_COMMAND, {
    description: "Changes the form of the approval requests of pi-mcp-adapter",
    handler: () => {
      changesForm = true;
      return Promise.resolve();
    },
  });
}
