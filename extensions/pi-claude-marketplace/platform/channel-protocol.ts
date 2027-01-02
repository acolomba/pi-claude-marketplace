import { stripVTControlCharacters } from "node:util";

import type { ExtensionAPI } from "./pi-api.ts";

const METHOD = "notifications/claude/channel";
const RESERVED_KEYS = new Set(["source", "__proto__", "constructor", "prototype"]);

export type Receiver = (
  server: string,
  content: string,
  meta: Readonly<Record<string, string>>,
) => void;

interface Session {
  readonly signal: AbortSignal;
  watchNotifications(methods: string[], notify: (method: string, params: unknown) => void): void;
  close(): void;
}

interface Protocol {
  connect(server: string): Promise<Session>;
  dispose(): void;
}

function register(pi: Pick<ExtensionAPI, "events">): Protocol | undefined {
  const request: {
    readonly version: number;
    readonly definition: object;
    result?: Protocol;
  } = {
    version: 1,
    definition: { namespace: "claude", requests: [], streams: [], notifications: [METHOD] },
  };
  try {
    pi.events.emit("pi-mcp-adapter:protocol:v1", request);
    const { result } = request;
    return typeof result?.dispose === "function" ? result : undefined;
  } catch {
    // A missing or incompatible adapter leaves channels off.
    return undefined;
  }
}

function record(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clean(text: string, limit: number): string {
  const bounded = text.slice(0, limit).replace(/[\uD800-\uDBFF]$/u, "");
  return stripVTControlCharacters(bounded).replaceAll(/(?![\n\t])\p{Cc}/gu, " ");
}

function metadata(value: unknown): Readonly<Record<string, string>> {
  if (!record(value)) {
    return {};
  }

  const entries: Array<[string, string]> = [];
  for (const [name, item] of Object.entries(value).slice(0, 32)) {
    if (typeof item === "string" && /^\w{1,64}$/u.test(name) && !RESERVED_KEYS.has(name)) {
      entries.push([name, clean(item, 1024)]);
    }
  }

  return Object.fromEntries(entries);
}

function deliver(server: string, params: unknown, receive: Receiver): void {
  if (!record(params) || typeof params.content !== "string") {
    return;
  }

  const content = clean(params.content, 65_536);
  if (content.trim() !== "") {
    receive(server, content, metadata(params.meta));
  }
}

function inactive(): void {
  // There is no registration to release.
}

/**
 * Observes approved servers over the adapter's existing connections.
 * Disposing the registration closes its sessions and all their watches.
 */
export async function watchChannels(
  pi: Pick<ExtensionAPI, "events">,
  servers: readonly string[],
  receive: Receiver,
): Promise<(server?: string) => void> {
  const protocol = servers.length === 0 ? undefined : register(pi);
  if (!protocol) {
    return inactive;
  }

  const sessions = new Map<string, Session>();
  let active = true;
  const dispose = (server?: string): void => {
    if (!active) {
      return;
    }

    try {
      if (server !== undefined) {
        const session = sessions.get(server);
        sessions.delete(server);
        session?.close();
        return;
      }

      active = false;
      sessions.clear();
      protocol.dispose();
    } catch {
      // Never expose an adapter error that may include credentials.
    }
  };

  const results = await Promise.allSettled(
    [...new Set(servers)].map(async (server) => {
      const session = await protocol.connect(server);
      try {
        sessions.set(server, session);
        session.watchNotifications([METHOD], (method, params) => {
          if (sessions.has(server) && !session.signal.aborted && method === METHOD) {
            deliver(server, params, receive);
          }
        });
      } catch (error: unknown) {
        sessions.delete(server);
        session.close();
        throw error;
      }
    }),
  );
  if (results.every((result) => result.status === "rejected")) {
    dispose();
  }

  return dispose;
}
