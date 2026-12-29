import {
  matchesRemoteSinkNamePattern,
  REMOTE_SINK_DENIED_NAMES,
} from "../../domain/claude-credential-denylist.ts";
import { OWNED_VARIABLE_PREFIX } from "../../domain/user-config.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import type { HookHandlerEntry } from "../../domain/components/hooks.ts";

function isHeaderMap(headers: unknown): headers is Record<string, string> {
  return (
    typeof headers === "object" &&
    headers !== null &&
    !Array.isArray(headers) &&
    Object.entries(headers).every(
      ([name, text]) => /^[!#$%&'*+.^`|~\w-]+$/.test(name) && typeof text === "string",
    )
  );
}

function excluded(name: string, reason: string): string {
  hookDebugLog(`http: env var $${name} ${reason}`);
  return "";
}

function headerVariable(
  name: string,
  allowed: readonly string[],
  configured: readonly string[] | undefined,
  env: NodeJS.ProcessEnv,
): string {
  if (!allowed.includes(name)) {
    return excluded(name, "not in allowedEnvVars");
  }

  if (configured !== undefined && !configured.includes(name)) {
    return excluded(name, "not in httpHookAllowedEnvVars");
  }

  const upper = name.toUpperCase();
  if (REMOTE_SINK_DENIED_NAMES.has(upper) || matchesRemoteSinkNamePattern(upper)) {
    return excluded(name, "is a credential");
  }

  // D-PO1-05: the name is public, so a plugin could read another one's option.
  if (upper.startsWith(OWNED_VARIABLE_PREFIX)) {
    return excluded(name, "holds a plugin option");
  }

  return Object.hasOwn(env, name) ? (env[name] ?? "") : "";
}

/** Expands one authorized hook's headers. Invalid declarations block the request. */
export function httpHookHeaders(
  decl: HookHandlerEntry,
  configured: readonly string[] | undefined,
  env: NodeJS.ProcessEnv,
): Record<string, string> | undefined {
  const { headers = {}, allowedEnvVars = [] } = decl;
  if (
    !isHeaderMap(headers) ||
    !Array.isArray(allowedEnvVars) ||
    !allowedEnvVars.every((name) => typeof name === "string")
  ) {
    return undefined;
  }

  const expanded = Object.create(null) as Record<string, string>;
  for (const [name, text] of Object.entries(headers)) {
    const key = name.toLowerCase();
    if (key === "content-length" || key === "transfer-encoding") {
      hookDebugLog(`http: ignored framing header ${key}`);
      continue;
    }

    expanded[key] = text
      .replace(/\$(?:\{[A-Za-z_]\w*\}|[A-Za-z_]\w*)/g, (reference) =>
        headerVariable(
          reference.startsWith("${") ? reference.slice(2, -1) : reference.slice(1),
          allowedEnvVars,
          configured,
          env,
        ),
      )
      .replace(/[\r\n]/g, "");
  }

  return expanded;
}
