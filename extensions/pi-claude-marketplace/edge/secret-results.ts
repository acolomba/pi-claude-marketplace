// edge/secret-results.ts
//
// D-PO5-06: replaces the user's secrets in the results of MCP tools. Pi runs the
// handlers of an event in the order of their registration and saves the result
// after the last one. So this handler registers before the hooks bridge, and a
// PostToolUse hook, the model, and the session file get the replaced result.
//
// A server keeps the secret that it started with, so the secrets of the session's
// start are read then, before the user can replace one.
//
// The result of any other tool stays as it is: a model that reads the secrets
// file with bash gets its text.
//
// While the user's secrets file cannot be read, or when the replacement fails,
// nobody knows whether the result holds a secret. So one fixed sentence takes the
// place of the whole result. After a failed replacement, the result stays as it is
// when the user is known to have no secret that this module looks for. A missing
// secrets file holds no secret and hides nothing. A `state.json` that cannot be read
// hides nothing either, because `orchestrators/secret-values.ts` knows the secrets
// without it.

import {
  MCP_PROXY_TOOL,
  MCP_TOOL_PREFIX,
} from "../domain/components/hooks/builtin-mcp-tool-names.ts";
import { isAdapterTool } from "../orchestrators/run-settings/mcp-limits.ts";
import { BUILTIN_MCP_SOURCE_PATH } from "../platform/pi-api.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { redactSecrets, secretSpellings } from "../shared/redact-secrets.ts";

import type { KnownSecrets, SecretValues } from "../orchestrators/secret-values.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolResultEvent,
  ToolResultEventResult,
} from "../platform/pi-api.ts";

/** What the model gets in the place of a result whose check failed. */
const FAILED_CHECK =
  "This result is hidden, because the check that keeps saved secrets out of it failed.";

/** What the model gets in the place of each result while the secrets are not known. */
const UNKNOWN_SECRETS =
  "This result is hidden, because it can hold a saved secret and the claude-plugins.secrets.json " +
  "of the user scope cannot be read. When the file is correct again, results are shown.";

/** The members of a result that Pi saves, or that a hook reads. */
type ResultMembers = Pick<ToolResultEvent, "content" | "details" | "structuredContent">;

/**
 * Whether an MCP server or pi-mcp-adapter's proxy gave the result of `toolName`.
 * The adapter can give a tool a name without `mcp__`, so the source of the tool
 * decides then (D-RG17-06). The name comes first, and Pi's tool list is read for
 * another name only.
 */
function isMcpTool(pi: ExtensionAPI, toolName: string): boolean {
  if (toolName.startsWith(MCP_TOOL_PREFIX) || toolName === MCP_PROXY_TOOL) {
    return true;
  }

  const listed = pi.getAllTools().find((tool) => tool.name === toolName);
  return (
    listed !== undefined &&
    (listed.sourceInfo.path === BUILTIN_MCP_SOURCE_PATH || isAdapterTool(pi, listed))
  );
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
 * The members that hide a whole result. Pi drops the structured content of a
 * result whose content changes alone, and it keeps the details that no handler
 * replaces, so these details are empty. The result stays an error or none.
 */
function hiddenResult(reason: string): ToolResultEventResult {
  return { content: [{ type: "text", text: reason }], details: {} };
}

/** NFR-2 / D-PO1-09: the debug line of a failure, which holds no text of its error. */
function logFailure(what: string, err: unknown): void {
  hookDebugLog(`${what}: ${err instanceof Error ? err.name : typeof err}`, "mcp");
}

/** Whether `toolName` is an MCP tool. One whose source cannot be read counts as one. */
function canBeMcpTool(pi: ExtensionAPI, toolName: string): boolean {
  try {
    return isMcpTool(pi, toolName);
  } catch (err) {
    logFailure("the source of a tool was not read", err);
    return true;
  }
}

/**
 * Registers the handler that puts `[secret]` in the place of each secret that
 * `secrets` knows, and the one that reads them at the start of a session. NFR-2:
 * neither throws, and an unexpected failure leaves one debug line. A result that
 * could not be checked is hidden.
 */
export function registerSecretResults(pi: ExtensionAPI, secrets: SecretValues): void {
  const known = (ctx: ExtensionContext): Promise<KnownSecrets> =>
    secrets.known(ctx.cwd, ctx.isProjectTrusted());

  pi.on("session_start", async (_event, ctx) => {
    try {
      await known(ctx);
    } catch (err) {
      logFailure("the secrets of a session's start were not read", err);
    }
  });

  pi.on("tool_result", async (event, ctx) => {
    if (!canBeMcpTool(pi, event.toolName)) {
      return undefined;
    }

    let spellings: readonly string[] | undefined;
    try {
      const found = await known(ctx);
      if (found.kind === "unreadable") {
        return hiddenResult(UNKNOWN_SECRETS);
      }

      spellings = secretSpellings(found.secrets);
      return replacedResult(event, spellings);
    } catch (err) {
      logFailure("secrets in a tool result were not replaced", err);
      return spellings?.length === 0 ? undefined : hiddenResult(FAILED_CHECK);
    }
  });
}
