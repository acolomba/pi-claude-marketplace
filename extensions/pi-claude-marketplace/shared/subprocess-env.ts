// shared/subprocess-env.ts
//
// D-CPL4-08 / PENF-03: the variables that a hook and a `!` command do not get,
// as in Claude Code: the login tokens of Claude Code, the file descriptors that
// hold one, and every setting of the telemetry exporter, whose headers can hold
// a key. Claude Code also removes the names with which it controls its own
// process. Those names hold no secret, so this module keeps them.
//
// Pi's own environment is never changed: Pi reads it, and so does its Bash tool.

const TELEMETRY_PREFIX = "OTEL_";

const TOKEN_VARIABLES: ReadonlySet<string> = new Set([
  "CCR_AGENT_PROXY_TOKEN_FILE_DESCRIPTOR",
  "CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR",
  "CLAUDE_CODE_OAUTH_TOKEN",
  "CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR",
  "CLAUDE_CODE_WEBSOCKET_AUTH_FILE_DESCRIPTOR",
  "CLAUDE_TRUSTED_DEVICE_TOKEN",
]);

// The names of variables ignore letter case on Windows. The telemetry prefix
// ignores it on every platform, as in Claude Code.
function isRemoved(name: string, platform: NodeJS.Platform): boolean {
  const upperCaseName = name.toUpperCase();
  return (
    upperCaseName.startsWith(TELEMETRY_PREFIX) ||
    TOKEN_VARIABLES.has(platform === "win32" ? upperCaseName : name)
  );
}

/**
 * D-CPL4-08 / PENF-03: a copy of `env` without the token and telemetry
 * variables that Claude Code keeps from a hook and a `!` command. `env` itself
 * does not change.
 */
export function withoutRemovedVariables(
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform,
): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([name]) => !isRemoved(name, platform)));
}
