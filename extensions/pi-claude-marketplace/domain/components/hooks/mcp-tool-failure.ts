// domain/components/hooks/mcp-tool-failure.ts
//
// The fixed sentences about an MCP tool hook that gave no usable answer
// (D-RG14-03). They name only what the hook declares. A server's own text
// could hold instructions, so none of it stands here.

/** Why an MCP tool hook gave no usable answer. */
export type McpFailureCause =
  | "tool-error"
  | "not-connected"
  | "call-failed"
  | "invalid-json"
  | "no-output"
  | "no-text"
  | "timeout";

/** D-RG14-05: why a hook whose `input` is nested too deep makes no call. */
export const MCP_INPUT_TOO_DEEP =
  "An MCP tool hook can't run because the input in its definition is nested more than 256 levels deep. Fix or remove that hook.";

/** D-RG14-03: the line that tells the user why the call of `tool` on `server` failed. */
export function mcpFailureText(cause: McpFailureCause, server: string, tool: string): string {
  switch (cause) {
    case "tool-error":
      return "The MCP tool returned an error.";
    case "not-connected":
      return `MCP server '${server}' not connected`;
    case "call-failed":
      return "The call to the MCP server failed.";
    case "invalid-json":
      return "The MCP tool's answer looks like JSON, but is not a valid hook output.";
    case "no-output":
      return "The MCP tool's answer is not a hook's JSON output, {} or empty.";
    case "no-text":
      return `MCP tool "${tool}" on server "${server}" answered without its text, which happens when a result is too large, so this hook gave no verdict. If this keeps happening, the tool must send a smaller answer.`;
    case "timeout":
      return "Hook cancelled";
  }
}

const STRICT_TAIL =
  " and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.";
const STRICT_DETAILS =
  " Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.";

/**
 * D-RG14-05: what the block of a strict hook says about a failed call to
 * `server`: `tail` ends its first line, and `detail` is its second line, or
 * empty when there is none.
 */
export function mcpStrictText(
  cause: McpFailureCause,
  server: string,
): { readonly tail: string; readonly detail: string } {
  if (cause === "timeout") {
    return { tail: STRICT_TAIL, detail: "" };
  }

  const line = mcpFailureText(cause === "no-text" ? "call-failed" : cause, server, "");
  return {
    tail: STRICT_TAIL,
    detail: cause === "not-connected" ? line : `${line}${STRICT_DETAILS}`,
  };
}

/**
 * D-RG14-05: why a guarded call is refused when the guard's answer came back
 * without its text. `line` is the cause.
 */
export function mcpCutAnswerRefusal(line: string): string {
  return `a PreToolUse mcp_tool hook could not run (${line}); refusing rather than skipping that gate`;
}
