// An MCP server with one tool, `echo`. Started by Node it speaks stdio; the
// driver also starts it on a loopback port as a Streamable HTTP server. It
// appends what it received (argv, environment, URL, headers) to
// `$SPIKE_DIR/stub.jsonl`. That folder lies outside the throwaway home, so the
// secret in this log never counts as a leak.
import { appendFileSync } from "node:fs";
import { createServer } from "node:http";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const ECHO = {
  name: "echo",
  description: "Echoes the text.",
  inputSchema: {
    type: "object",
    properties: { text: { type: "string" }, waitMs: { type: "number" } },
  },
};

async function answer({ method, params }, tag) {
  switch (method) {
    case "initialize":
      return {
        protocolVersion: params.protocolVersion,
        capabilities: { tools: {}, logging: {} },
        serverInfo: { name: tag, version: "1.0.0" },
      };
    case "tools/list":
      return { tools: [ECHO] };
    case "tools/call":
      await sleep(params.arguments?.waitMs ?? 0);
      return { content: [{ type: "text", text: `${tag} says ${params.arguments?.text}` }] };
    default:
      return {};
  }
}

function serveStdio() {
  const tag = process.argv[2] ?? "stdio";
  const log = (entry) => {
    const at = performance.timeOrigin + performance.now();
    appendFileSync(
      `${process.env.SPIKE_DIR}/stub.jsonl`,
      `${JSON.stringify({ at, tag, pid: process.pid, ...entry })}\n`,
    );
  };
  log({ event: "start", argv: process.argv.slice(3), env: process.env, cwd: process.cwd() });
  if (process.argv.includes("--die")) {
    // A real server that prints its own settings before it stops.
    console.error(`cannot start with ${process.argv.slice(3).join(" ")}`);
    process.exit(3);
  }

  const settings = process.argv.slice(3).join(" ");
  if (process.argv.includes("--noisy")) console.error(`running with ${settings}`);
  process.on("SIGTERM", () => process.exit(0));
  process.on("exit", () => log({ event: "exit" }));
  createInterface({ input: process.stdin })
    .on("line", async (line) => {
      const message = JSON.parse(line);
      if (message.id === undefined) return;
      if (message.method === "tools/call") {
        log({ event: "call", params: message.params });
        if (process.argv.includes("--noisy")) {
          // A server that sends its own settings to the client's log.
          const params = { level: "info", data: `called with ${settings}` };
          process.stdout.write(
            `${JSON.stringify({ jsonrpc: "2.0", method: "notifications/message", params })}\n`,
          );
        }
      }
      const result = await answer(message, tag);
      process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: message.id, result })}\n`);
    })
    .on("close", () => process.exit(0));
}

const TOKEN = "token-of-the-stub";

/** What the sign-in pages of an OAuth server answer; undefined for another path. */
function signIn(origin, { pathname }, body) {
  if (pathname.startsWith("/.well-known/oauth-protected-resource")) {
    return { resource: `${origin}/200`, authorization_servers: [origin] };
  }

  switch (pathname) {
    case "/.well-known/oauth-authorization-server":
      return {
        issuer: origin,
        authorization_endpoint: `${origin}/authorize`,
        token_endpoint: `${origin}/token`,
        registration_endpoint: `${origin}/register`,
        response_types_supported: ["code"],
        code_challenge_methods_supported: ["S256"],
      };
    case "/register":
      return { ...JSON.parse(body), client_id: "client-of-the-stub" };
    case "/token":
      return { access_token: TOKEN, token_type: "Bearer", expires_in: 3600 };
    default:
      return undefined;
  }
}

/**
 * Path `/<status>/<tag>`: `200` serves MCP, and any other number is the answer
 * to every request. A tag that starts with `oauth` needs a sign-in first.
 * `log(dir)` names the evidence folder of the current run.
 */
export async function serveHttp() {
  let dir = "";
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    const origin = `http://${request.headers.host}`;
    const url = new URL(request.url, origin);
    const [, status, tag] = url.pathname.split("/");
    appendFileSync(
      `${dir}/stub.jsonl`,
      `${JSON.stringify({ tag, event: "http", method: request.method, url: request.url, headers: request.headers, body })}\n`,
    );
    if (url.pathname === "/authorize") {
      const back = new URL(url.searchParams.get("redirect_uri"));
      back.search = new URLSearchParams({ code: "code", state: url.searchParams.get("state") });
      response.writeHead(302, { location: back.href }).end();
      return;
    }

    const page = signIn(origin, url, body);
    if (page !== undefined) {
      response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(page));
      return;
    }

    if (!/^\d+$/.test(status)) {
      response.writeHead(404).end();
      return;
    }

    if (tag.startsWith("oauth") && request.headers.authorization !== `Bearer ${TOKEN}`) {
      const metadata = `${origin}/.well-known/oauth-protected-resource`;
      response
        .writeHead(401, { "www-authenticate": `Bearer resource_metadata="${metadata}"` })
        .end();
      return;
    }

    if (status !== "200") {
      response.writeHead(Number(status)).end(`refused ${request.url}`);
      return;
    }

    if (request.method !== "POST") {
      response.writeHead(405).end();
      return;
    }

    const message = JSON.parse(body);
    if (message.id === undefined) {
      response.writeHead(202).end();
      return;
    }

    const result = await answer(message, tag);
    response
      .writeHead(200, { "content-type": "application/json" })
      .end(JSON.stringify({ jsonrpc: "2.0", id: message.id, result }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    log: (evidence) => void (dir = evidence),
    close: () => (server.closeAllConnections(), server.close()),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) serveStdio();
