import { serializeLiteral } from "../../bridges/mcp/adapter-escape.ts";
import { BUILTIN_FIELD_ENCODER } from "../../bridges/mcp/builtin-escape.ts";
import { looksLikeSecretName } from "../../domain/claude-credential-denylist.ts";
import { isDeniedVariable } from "../../domain/claude-variable-fill.ts";
import { remoteHeadersHelper } from "../../domain/mcp-server-features.ts";
import { mcpServerDisplayName } from "../../domain/name.ts";
import { NODE_PROCESS_HOST, type ProcessSpawn } from "../../platform/process-run.ts";
import { NODE_PROMPT_SHELL_SPAWN } from "../../platform/prompt-shell.ts";
import { mcpHelperHeaders } from "../../platform/source-command.ts";

export interface HeaderHelper {
  readonly command: string;
  readonly pluginRoot: string;
  readonly name: string;
}

export function headerHelper(
  config: unknown,
  pluginRoot: string,
  prefix: string,
  server: string,
): HeaderHelper | undefined {
  const command = remoteHeadersHelper(config);
  return command === undefined
    ? undefined
    : { command, pluginRoot, name: mcpServerDisplayName(prefix, server) };
}

type HeadersMap = Record<string, string>;
type Cache = Map<string, Promise<HeadersMap>>;

// A session start and its load reconcile can register the same server twice.
// Share only within the current session. A reload starts with an empty cache.
const sessions = new WeakMap<object, Cache>();

export function resetHeaderHelpers(session: object): void {
  sessions.delete(session);
}

// Claude scrubs matching values even when the query key has an ordinary name.
function helperEnvironment(url: string): { env: NodeJS.ProcessEnv; url: string } {
  const env: NodeJS.ProcessEnv = {};
  const secrets: string[] = [];
  for (const [key, value] of Object.entries(process.env)) {
    if (looksLikeSecretName(key) || isDeniedVariable("remote", key.toUpperCase(), value)) {
      if (value) {
        secrets.push(value);
      }
    } else {
      env[key] = value;
    }
  }

  secrets.sort((a, b) => b.length - a.length);
  const address = secrets.reduce((text, secret) => text.replaceAll(secret, "REDACTED"), url);
  return { env, url: address };
}

function readHeaders(session: object, helper: HeaderHelper, url: string): Promise<HeadersMap> {
  const cache = sessions.get(session) ?? new Map<string, Promise<HeadersMap>>();
  sessions.set(session, cache);
  const key = JSON.stringify([helper, url]);
  const headers =
    cache.get(key) ??
    mcpHelperHeaders({
      ...helper,
      ...helperEnvironment(url),
      launcher: { spawn: NODE_PROMPT_SHELL_SPAWN as ProcessSpawn, host: NODE_PROCESS_HOST },
    });
  cache.set(key, headers);
  return headers;
}

/** D-CPL21-05. Only the winning registration gets to run a command. */
export async function applyHeaderHelper(
  session: object,
  helper: HeaderHelper | undefined,
  config: {
    readonly command?: unknown;
    readonly url?: unknown;
    readonly headers?: unknown;
    readonly disabled?: unknown;
  },
  implementation: "adapter" | "builtin",
): Promise<void> {
  // walkEnabledRecords has already excluded disabled plugins. Only the adapter
  // carries a separate server switch into this registration.
  if (helper === undefined || typeof config.url !== "string" || config.disabled === true) {
    return;
  }

  const derived = await readHeaders(session, helper, config.url);
  const entries = Object.entries(derived);
  if (entries.length === 0) {
    return;
  }

  const encode = implementation === "adapter" ? serializeLiteral : BUILTIN_FIELD_ENCODER.literal;
  const original = Object.entries((config.headers ?? {}) as HeadersMap);
  const headers = Object.fromEntries([
    ...original.filter(([name]) => !Object.hasOwn(derived, name.toLowerCase())),
    ...entries.map(([name, value]) => [name, encode(value, true)] as const),
  ]);
  Object.assign(config, { headers });
  if (implementation === "adapter" && Object.hasOwn(derived, "authorization")) {
    Reflect.deleteProperty(config, "auth");
  }
}
