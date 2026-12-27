// edge/secret-results.ts
//
// D-PO5-06: replaces the user's secrets in the results of MCP tools. Pi runs the
// handlers of an event in the order of their registration and saves the result
// after the last one. So this handler registers before the hooks bridge, and a
// PostToolUse hook, the model, and the session file get the replaced result.
//
// The result of any other tool stays as it is: a model that reads the secrets
// file with bash gets its text.

import {
  isMcpProxyToolName,
  MCP_TOOL_PREFIX,
} from "../domain/components/hooks/builtin-mcp-tool-names.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { redactSecrets, secretSpellings } from "../shared/redact-secrets.ts";

import type { SecretValues } from "../orchestrators/secret-values.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolResultEvent,
  ToolResultEventResult,
} from "../platform/pi-api.ts";

/** The members of a result that Pi saves, or that a hook reads. */
type ResultMembers = Pick<ToolResultEvent, "content" | "details" | "structuredContent">;

function isMcpResult({ toolName }: ToolResultEvent): boolean {
  return toolName.startsWith(MCP_TOOL_PREFIX) || isMcpProxyToolName(toolName);
}

/**
 * The replaced members of `event`, or `undefined` when none holds a secret. All
 * of them come back together, because Pi drops the structured content of a
 * result whose content changes alone.
 */
function replacedResult(
  event: ToolResultEvent,
  spellings: readonly string[],
): ToolResultEventResult | undefined {
  const { content, details, structuredContent }: ResultMembers = event;
  // The replacement changes texts only, so each member keeps its shape.
  const shown = {
    content: redactSecrets(content, spellings) as typeof content,
    details: redactSecrets(details, spellings),
    structuredContent: redactSecrets(structuredContent, spellings) as typeof structuredContent,
  };
  if (
    shown.content === content &&
    shown.details === details &&
    shown.structuredContent === structuredContent
  ) {
    return undefined;
  }

  return {
    content: shown.content,
    details: shown.details,
    ...(shown.structuredContent === undefined
      ? {}
      : { structuredContent: shown.structuredContent }),
  };
}

/**
 * Registers the handler that puts `[secret]` in the place of each secret that
 * `secrets` knows. NFR-2: it never throws, and an unexpected failure leaves one
 * debug line and the result as it was.
 */
export function registerSecretResults(pi: ExtensionAPI, secrets: SecretValues): void {
  const replaced = async (
    event: ToolResultEvent,
    ctx: ExtensionContext,
  ): Promise<ToolResultEventResult | undefined> => {
    try {
      const known = await secrets.known(ctx.cwd, ctx.isProjectTrusted());
      return replacedResult(event, secretSpellings(known));
    } catch (err) {
      const kind = err instanceof Error ? err.name : typeof err;
      hookDebugLog(`secrets in a tool result were not replaced: ${kind}`, "mcp");
      return undefined;
    }
  };

  pi.on("tool_result", (event, ctx) => (isMcpResult(event) ? replaced(event, ctx) : undefined));
}
