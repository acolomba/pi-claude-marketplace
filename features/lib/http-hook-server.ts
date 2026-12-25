/** @fileoverview A scenario's loopback HTTP hook endpoint and complete request history. */

import { once } from "node:events";
import { createServer } from "node:http";

import type { IncomingMessage, ServerResponse } from "node:http";

/** A normal reply, a pending request or a connection reset. */
export type ResponseScript =
  | "hold"
  | "destroy"
  | {
      readonly status: number;
      readonly body: string;
      readonly contentType?: string;
      readonly location?: string;
    };

/** One arrival, including both the wire bytes and any JSON they decode to. */
export interface HookRequest {
  readonly method: string;
  readonly path: string;
  readonly headers: IncomingMessage["headersDistinct"];
  bytes: Buffer;
  json?: unknown;
  /** Resolves when the client closes an unanswered request. */
  closed?: Promise<void>;
}

/** A server that answers each path and query as armed until the scenario ends. */
export interface HttpHookServer {
  readonly origin: string;
  readonly requests: readonly HookRequest[];
  /** Repeats the final reply if the path receives more requests. */
  arm(path: string, reply: ResponseScript, ...next: ResponseScript[]): void;
  close(): Promise<void>;
}

function respond(response: ServerResponse, reply: ResponseScript | undefined): void {
  if (reply === "hold") {
    return;
  }

  if (reply === "destroy") {
    response.destroy();
    return;
  }

  if (reply?.location !== undefined) {
    response.setHeader("Location", reply.location);
  }

  response.writeHead(reply?.status ?? 404, {
    "Content-Type": reply?.contentType ?? "application/json",
  });
  response.end(reply?.body);
}

/** Starts a fresh server on a port that the OS chooses. */
export async function startHttpHookServer(): Promise<HttpHookServer> {
  const requests: HookRequest[] = [];
  const scripts = new Map<string, ResponseScript[]>();
  const server = createServer((request, response) => {
    const record: HookRequest = {
      method: request.method ?? "",
      path: request.url ?? "",
      headers: request.headersDistinct,
      bytes: Buffer.alloc(0),
    };
    // Record arrivals before reading the body, including aborted requests.
    requests.push(record);
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    request.on("error", () => {
      record.bytes = Buffer.concat(chunks);
      response.destroy();
    });
    request.on("end", () => {
      record.bytes = Buffer.concat(chunks);
      try {
        record.json = JSON.parse(record.bytes.toString("utf8"));
      } catch {
        // A malformed body stays visible as bytes in the request log.
      }

      const replies = scripts.get(record.path);
      const reply = replies !== undefined && replies.length > 1 ? replies.shift() : replies?.[0];
      if (reply === "hold") {
        record.closed = new Promise<void>((resolve) => {
          response.once("close", resolve);
        });
      }

      respond(response, reply);
    });
  });
  const host = "127.0.0.1";
  server.listen({ port: 0, host });
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string" || address.address !== host) {
    server.close();
    throw new Error("the HTTP hook server must listen on loopback");
  }

  const origin = `http://${host}:${address.port}`;
  return {
    origin,
    requests,
    arm(path, reply, ...next) {
      if (!path.startsWith("/") || new URL(path, origin).origin !== origin) {
        throw new Error("the hook path must point to this scenario's HTTP server");
      }

      scripts.set(path, [reply, ...next]);
    },
    async close() {
      if (!server.listening) {
        return;
      }

      const closed = once(server, "close");
      server.close();
      server.closeAllConnections();
      await closed;
    },
  };
}
