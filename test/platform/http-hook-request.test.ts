import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once, getEventListeners, EventEmitter } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer, type RequestListener, type Server } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { getDefaultAutoSelectFamily, setDefaultAutoSelectFamily, Socket } from "node:net";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { TLSSocket } from "node:tls";
import { promisify } from "node:util";

import { collectStreamText } from "../../extensions/pi-claude-marketplace/bridges/hooks/stream-text.ts";
import { hookDestination } from "../../extensions/pi-claude-marketplace/domain/components/hooks/http-address.ts";
import {
  requestHttpHook,
  type HttpHookRequest,
} from "../../extensions/pi-claude-marketplace/platform/http-hook-request.ts";

async function start(t: TestContext, server: Server, host = "127.0.0.1"): Promise<URL> {
  const sockets = new Set<Socket>();
  server.on("connection", (socket) => {
    sockets.add(socket);
  });
  t.after(async () => {
    for (const socket of sockets) {
      socket.destroy();
    }

    await server[Symbol.asyncDispose]();
  });
  server.listen(0, host);
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  return new URL(`http://127.0.0.1:${address.port}/hook?q=1#fragment`);
}

function listen(t: TestContext, respond: RequestListener, host?: string): Promise<URL> {
  return start(t, createServer(respond), host);
}

const LOOPBACK = { address: "127.0.0.1", family: 4 };

// A kernel that starts with IPv6 off cannot open an IPv6 socket, and it lists no ::1 address.
const IPV6_SKIP = Object.values(networkInterfaces()).some((addresses) =>
  addresses?.some(({ address }) => address === "::1"),
)
  ? false
  : "this machine has no IPv6 loopback address";

function request(url: URL): HttpHookRequest {
  return {
    url,
    body: '{"input":"μ"}',
    headers: {},
    signal: new AbortController().signal,
    proxyEnv: {},
    destination: hookDestination,
    resolve: () => Promise.resolve([LOOPBACK]),
    refusal: () => undefined,
    collect: collectStreamText,
    limit: 256,
  };
}

test("posts the exact JSON bytes to the checked answer once", async (t) => {
  // arrange
  const requests: unknown[] = [];
  const url = await listen(t, (incoming, response) => {
    const chunks: Buffer[] = [];
    incoming.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    incoming.on("end", () => {
      requests.push({
        path: incoming.url,
        method: incoming.method,
        headers: incoming.headers,
        bytes: Buffer.concat(chunks),
      });
      response.end("ok");
    });
  });
  url.hostname = "hook.test";
  url.username = "key";
  url.password = "p%40ss";
  const names: string[] = [];

  // act
  const reply = await requestHttpHook({
    ...request(url),
    resolve: (name, options) => {
      assert.strictEqual(options.all, true);
      names.push(name);
      return Promise.resolve(names.length === 1 ? [LOOPBACK] : []);
    },
  });

  // assert
  assert.deepStrictEqual(reply, { status: 200, body: "ok" });
  assert.deepStrictEqual(names, ["hook.test"]);
  assert.deepStrictEqual(requests, [
    {
      method: "POST",
      path: "/hook?q=1",
      headers: {
        host: url.host,
        accept: "application/json, text/plain, */*",
        "content-type": "application/json",
        "content-length": "14",
        authorization: "Basic a2V5OnBAc3M=",
        connection: "close",
      },
      bytes: Buffer.from('{"input":"μ"}'),
    },
  ]);
});

for (const status of [301, 302, 303, 307, 308, 500]) {
  test(`stops at ${status} without reading a decision or following a redirect`, async (t) => {
    // arrange
    const paths: string[] = [];
    const second = await listen(t, (_, response) => {
      paths.push("second");
      response.end();
    });
    const first = await listen(t, (_, response) => {
      paths.push("first");
      response.writeHead(status, { location: second.href });
      response.write('{"decision":"block"}');
    });

    // act
    const reply = await requestHttpHook({
      ...request(first),
      destination: () => ({ loopback: true }),
    });

    // assert
    assert.deepStrictEqual(reply, { status, body: "" });
    assert.deepStrictEqual(paths, ["first"]);
  });
}

test("closes an upgraded connection without reading its body", async (t) => {
  // arrange
  const url = await listen(t, (_, response) => {
    response.writeHead(101, { connection: "Upgrade", upgrade: "websocket" });
    response.end();
  });

  // act
  const reply = await requestHttpHook(request(url));

  // assert
  assert.deepStrictEqual(reply, { status: 101, body: "" });
});

test("refuses a mixed answer before connecting to the first address", async (t) => {
  // arrange
  const paths: string[] = [];
  const url = await listen(t, (incoming, response) => {
    paths.push(incoming.url ?? "");
    response.end();
  });
  url.hostname = "mixed.test";
  const proxy = await listen(t, (_, response) => {
    response.end("proxy");
  });
  const answers = [LOOPBACK, { address: "127.0.0.2", family: 4 }];

  // act & assert
  await assert.rejects(
    requestHttpHook({
      ...request(url),
      proxyEnv: { HTTP_PROXY: proxy.origin, NO_PROXY: url.host },
      resolve: () => Promise.resolve(answers),
      refusal: (name, address) =>
        address === "127.0.0.2" ? `Blocked ${name} ${address}` : undefined,
    }),
    { message: "Blocked mixed.test 127.0.0.2" },
  );
  assert.deepStrictEqual(paths, []);
});

test("refuses a literal before it connects", async (t) => {
  // arrange
  const url = await listen(t, (_, response) => {
    response.end();
  });
  t.mock.method(Socket.prototype, "connect", () => assert.fail("unexpected connection"));

  // act & assert
  await assert.rejects(
    requestHttpHook({
      ...request(url),
      destination: () => ({ loopback: false, refusal: "Blocked literal" }),
    }),
    { message: "Blocked literal" },
  );
});

test("lets the proxy handle a literal that direct connections refuse", async (t) => {
  // arrange
  const url = await listen(t, (_, response) => {
    response.end("direct");
  });
  const proxy = await listen(t, (incoming, response) => {
    response.end(incoming.url);
  });

  // act
  const reply = await requestHttpHook({
    ...request(url),
    proxyEnv: { HTTP_PROXY: proxy.origin, http_proxy: "" },
    destination: () => ({ loopback: false, refusal: "Blocked literal" }),
  });

  // assert
  assert.deepStrictEqual(reply, { status: 200, body: `${url.origin}/hook?q=1` });
});

for (const [protocol, port] of [
  ["http:", 80],
  ["https:", 443],
] as const) {
  test(`refuses a literal that NO_PROXY sends direct on port ${port}`, async (t) => {
    // arrange
    const proxy = await listen(t, (_, response) => {
      response.end("proxy");
    });
    const url = new URL(`${protocol}//127.0.0.1/`);
    t.mock.method(Socket.prototype, "connect", () => assert.fail("unexpected connection"));

    // act & assert
    await assert.rejects(
      requestHttpHook({
        ...request(url),
        proxyEnv: {
          HTTP_PROXY: proxy.origin,
          HTTPS_PROXY: proxy.origin,
          NO_PROXY: `${url.hostname}:${port}`,
        },
        destination: () => ({ loopback: false, refusal: "Blocked literal" }),
      }),
      { message: "Blocked literal" },
    );
  });
}

test("keeps an HTTPS request off the proxy that HTTP_PROXY names", async (t) => {
  // arrange
  const proxy = await listen(t, (_, response) => {
    response.end("proxy");
  });

  // act & assert
  await assert.rejects(
    requestHttpHook({
      ...request(new URL("https://hook.test/")),
      proxyEnv: { HTTP_PROXY: proxy.origin },
      destination: () => ({ loopback: false, refusal: "Blocked literal" }),
    }),
    { message: "Blocked literal" },
  );
});

for (const [protocol, contacted] of [
  ["http:", "HTTP_PROXY request"],
  ["https:", "HTTPS_PROXY connect"],
] as const) {
  test(`sends an ${protocol} request to the proxy of its own protocol`, async (t) => {
    // arrange
    const requests: string[] = [];
    async function recordingProxy(name: string): Promise<string> {
      const server = createServer((_, response) => {
        requests.push(`${name} request`);
        response.end();
      });
      server.on("connect", (_, socket) => {
        requests.push(`${name} connect`);
        socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
      });
      return (await start(t, server)).origin;
    }

    const proxyEnv = {
      HTTP_PROXY: await recordingProxy("HTTP_PROXY"),
      HTTPS_PROXY: await recordingProxy("HTTPS_PROXY"),
    };

    // act
    await Promise.allSettled([
      requestHttpHook({ ...request(new URL(`${protocol}//hook.test/`)), proxyEnv }),
    ]);

    // assert
    assert.deepStrictEqual(requests, [contacted]);
  });
}

test("sends the absolute URL to the lowercase proxy without resolving the target", async (t) => {
  // arrange
  const requests: unknown[] = [];
  const url = await listen(t, (_, response) => {
    requests.push("direct");
    response.end();
  });
  url.hostname = "hook.test";
  const upper = await listen(t, (_, response) => {
    requests.push("upper");
    response.end();
  });
  const lower = await listen(t, (incoming, response) => {
    requests.push([incoming.method, incoming.url, incoming.headers.host]);
    response.writeHead(307, { location: upper.href });
    response.end();
  });

  // act
  const reply = await requestHttpHook({
    ...request(url),
    proxyEnv: { HTTP_PROXY: upper.origin, http_proxy: lower.origin, NO_PROXY: "hook.test:1" },
    resolve: () => assert.fail("unexpected lookup"),
  });

  // assert
  assert.deepStrictEqual(reply, { status: 307, body: "" });
  assert.deepStrictEqual(requests, [["POST", `${url.origin}/hook?q=1`, url.host]]);
});

test("checks the single direct lookup selected by lowercase no_proxy", async (t) => {
  // arrange
  const url = await listen(t, (_, response) => {
    response.end("direct");
  });
  url.hostname = "hook.test";
  const proxy = await listen(t, (_, response) => {
    response.end("proxy");
  });
  const checked: string[] = [];

  // act
  const reply = await requestHttpHook({
    ...request(url),
    proxyEnv: { HTTP_PROXY: proxy.origin, no_proxy: "*.test", NO_PROXY: "other.test" },
    refusal: (name, address) => {
      checked.push(`${name} ${address}`);
      return undefined;
    },
  });

  // assert
  assert.deepStrictEqual(reply, { status: 200, body: "direct" });
  assert.deepStrictEqual(checked, ["hook.test 127.0.0.1"]);
});

for (const [host, bind] of [
  ["localhost", "127.0.0.1"],
  ["LOCALHOST.", "127.0.0.1"],
  ["127.1", "127.0.0.1"],
  ["127.2.3.4", "127.2.3.4"],
  ["[::1]", "::1"],
  ["[::ffff:127.0.0.1]", "127.0.0.1"],
] as const) {
  const skip = host.startsWith("[") && IPV6_SKIP;

  test(`contacts ${host} directly even with a proxy`, { skip }, async (t) => {
    // arrange
    const url = await listen(
      t,
      (_, response) => {
        response.end("direct");
      },
      bind,
    );
    url.hostname = host;
    const proxy = await listen(t, (_, response) => {
      response.end("proxy");
    });

    // act
    const reply = await requestHttpHook({
      ...request(url),
      proxyEnv: { HTTP_PROXY: proxy.origin },
    });

    // assert
    assert.deepStrictEqual(reply, { status: 200, body: "direct" });
  });
}

for (const proxy of ["http://user:secret@", "socks://user:secret@127.0.0.1"]) {
  test(`rejects an invalid ${proxy.split(":")[0]} proxy without revealing it or going direct`, async (t) => {
    // arrange
    const url = await listen(t, (_, response) => {
      response.end("direct");
    });
    url.hostname = "hook.test";

    // act & assert
    await assert.rejects(
      requestHttpHook({
        ...request(url),
        proxyEnv: { HTTP_PROXY: proxy },
        headers: { authorization: "secret" },
        resolve: () => assert.fail("unexpected lookup"),
      }),
      { message: "Invalid HTTP hook proxy configuration" },
    );
  });
}

const EXEC_FILE = promisify(execFile);

async function tlsFixture(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), "hook-tls-"));
  t.after(async () => {
    await rm(directory, { recursive: true, force: true });
  });
  const ca = join(directory, "cert.pem");
  const key = join(directory, "key.pem");
  await EXEC_FILE(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-nodes",
      "-keyout",
      key,
      "-out",
      ca,
      "-days",
      "1",
      "-subj",
      "/CN=hook.test",
      "-addext",
      "subjectAltName=DNS:hook.test",
    ],
    { env: { PATH: process.env.PATH } },
  );
  const server = createHttpsServer(
    { key: await readFile(key), cert: await readFile(ca) },
    (incoming, response) => {
      assert.ok(incoming.socket instanceof TLSSocket);
      response.end(`${incoming.socket.servername} ${incoming.headers.host}`);
    },
  );
  const url = await start(t, server);
  url.protocol = "https:";
  url.hostname = "hook.test";
  return { server, url, ca };
}

// Node reads NODE_EXTRA_CA_CERTS at startup. Give the child only its test
// certificate and the isolated homes that the test runner uses.
async function trustedRequest(url: URL, ca: string, proxy = "", host = ""): Promise<unknown> {
  const script = `
    import { requestHttpHook } from "./extensions/pi-claude-marketplace/platform/http-hook-request.ts";
    import { collectStreamText } from "./extensions/pi-claude-marketplace/bridges/hooks/stream-text.ts";
    const names = [];
    const options = {
      url: new URL(process.argv[1]), body: "{}", headers: process.argv[3] ? { host: process.argv[3] } : {}, limit: 256,
      signal: AbortSignal.timeout(5000), proxyEnv: { HTTPS_PROXY: process.argv[2] },
      destination: () => ({ loopback: false }), refusal: () => undefined,
      resolve: async (name) => {
        names.push(name);
        return [{ address: "127.0.0.1", family: 4 }];
      },
      collect: collectStreamText,
    };
    try {
      const reply = await requestHttpHook(options);
      process.stdout.write(JSON.stringify({ reply, names }));
    } catch (error) {
      process.stdout.write(JSON.stringify({ code: error.code, names }));
    }
  `;
  const { stdout } = await EXEC_FILE(
    process.execPath,
    ["--input-type=module", "--eval", script, url.href, proxy, host],
    {
      env: {
        HOME: process.env.HOME,
        PI_CODING_AGENT_DIR: process.env.PI_CODING_AGENT_DIR,
        CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR,
        NODE_EXTRA_CA_CERTS: ca,
      },
      timeout: 10000,
    },
  );
  return JSON.parse(stdout);
}

test("rejects a self-signed certificate without the test CA", async (t) => {
  // arrange
  const { url } = await tlsFixture(t);

  // act & assert
  await assert.rejects(requestHttpHook(request(url)), { code: "DEPTH_ZERO_SELF_SIGNED_CERT" });
});

test("D-RG11-05: rejects a self-signed certificate when the environment turns TLS checks off", async (t) => {
  // arrange
  const previous = process.env.NODE_TLS_REJECT_UNAUTHORIZED;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
    } else {
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = previous;
    }
  });
  const { url } = await tlsFixture(t);
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

  // act & assert
  await assert.rejects(requestHttpHook(request(url)), { code: "DEPTH_ZERO_SELF_SIGNED_CERT" });
});

test("preserves the TLS name and port when pinned to loopback", async (t) => {
  // arrange
  const { url, ca } = await tlsFixture(t);

  // act
  const exchange = await trustedRequest(url, ca);

  // assert
  assert.deepStrictEqual(exchange, {
    reply: { status: 200, body: `hook.test ${url.host}` },
    names: ["hook.test"],
  });
});

test("keeps the TLS identity when the hook overrides Host", async (t) => {
  // arrange
  const { url, ca } = await tlsFixture(t);

  // act
  const exchange = await trustedRequest(url, ca, "", "alias.test");

  // assert
  assert.deepStrictEqual(exchange, {
    reply: { status: 200, body: "hook.test alias.test" },
    names: ["hook.test"],
  });
});

test("rejects the wrong name on a trusted listener", async (t) => {
  // arrange
  const { url, ca } = await tlsFixture(t);
  url.hostname = "other.test";

  // act
  const exchange = await trustedRequest(url, ca);

  // assert
  assert.deepStrictEqual(exchange, { code: "ERR_TLS_CERT_ALTNAME_INVALID", names: ["other.test"] });
});

test("keeps the TLS identity through CONNECT without a local lookup", async (t) => {
  // arrange
  const { url, ca, server } = await tlsFixture(t);
  const proxy = createServer();
  const targets: string[] = [];
  proxy.on("connect", (incoming, socket) => {
    targets.push(String(incoming.url));
    socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    server.emit("connection", socket);
  });
  const address = await start(t, proxy);

  // act
  const exchange = await trustedRequest(url, ca, address.origin);

  // assert
  assert.deepStrictEqual(exchange, {
    reply: { status: 200, body: `hook.test ${url.host}` },
    names: [],
  });
  assert.deepStrictEqual(targets, [url.host]);
});

test("hides the proxy address when CONNECT fails without a retry", async (t) => {
  // arrange
  const targets: string[] = [];
  const server = createServer();
  server.on("connect", (incoming, socket) => {
    targets.push(String(incoming.url));
    socket.end("HTTP/1.1 502 secret\r\n\r\n");
  });
  const proxy = await start(t, server);
  proxy.username = "user";
  proxy.password = "password";

  // act & assert
  await assert.rejects(
    requestHttpHook({
      ...request(new URL("https://hook.test/")),
      proxyEnv: { HTTPS_PROXY: proxy.href },
      resolve: () => assert.fail("unexpected lookup"),
    }),
    { message: "HTTP hook proxy tunnel failed" },
  );
  assert.deepStrictEqual(targets, ["hook.test:443"]);
});

test("closes a pending CONNECT when cancelled", { timeout: 5000 }, async (t) => {
  // arrange
  const controller = new AbortController();
  const events = new EventEmitter();
  const closed = once(events, "closed");
  const server = createServer();
  server.on("connect", (_, socket) => {
    socket.once("end", () => {
      socket.end();
    });
    socket.once("close", () => {
      events.emit("closed");
    });
    socket.resume();
    controller.abort();
  });
  const proxy = await start(t, server);

  // act
  const pending = requestHttpHook({
    ...request(new URL("https://hook.test/")),
    signal: controller.signal,
    proxyEnv: { https_proxy: proxy.origin },
    resolve: () => assert.fail("unexpected lookup"),
  });

  // assert
  await assert.rejects(pending, { name: "AbortError" });
  await closed;
  assert.deepStrictEqual(getEventListeners(controller.signal, "abort"), []);
});

test(
  "discards a decision when a timeout races with the first response",
  { timeout: 5000 },
  async (t) => {
    // arrange
    const controller = new AbortController();
    const events = new EventEmitter();
    const closed = once(events, "closed");
    const url = await listen(t, (incoming, response) => {
      incoming.socket.once("close", () => {
        events.emit("closed");
      });
      controller.abort(new DOMException("Expired", "TimeoutError"));
      response.end('{"decision":"block"}');
    });

    // act
    const pending = requestHttpHook({ ...request(url), signal: controller.signal });

    // assert
    await assert.rejects(pending, { name: "AbortError", code: "ABORT_ERR" });
    await closed;
    assert.deepStrictEqual(getEventListeners(controller.signal, "abort"), []);
  },
);

test("retains explicit headers and sends no ambient credentials", async (t) => {
  // arrange
  const url = await listen(t, (incoming, response) => {
    response.end(JSON.stringify(incoming.headers));
  });

  // act
  const reply = await requestHttpHook({
    ...request(url),
    headers: { accept: "application/json", "x-key": "key" },
  });

  // assert
  assert.deepStrictEqual(JSON.parse(reply.body), {
    host: url.host,
    accept: "application/json",
    "content-type": "application/json",
    "content-length": "14",
    "x-key": "key",
    connection: "close",
  });
});

test("rejects a protocol other than HTTP or HTTPS", async () => {
  // arrange
  const url = new URL("ftp://127.0.0.1/");

  // act & assert
  await assert.rejects(requestHttpHook(request(url)), /protocol/);
});

test("uses the first checked address when the socket requests one answer", async (t) => {
  // arrange
  const previous = getDefaultAutoSelectFamily();
  t.after(() => {
    setDefaultAutoSelectFamily(previous);
  });
  setDefaultAutoSelectFamily(false);
  const url = await listen(t, (incoming, response) => {
    response.end(incoming.headers.host);
  });
  url.hostname = "single.test";

  // act
  const reply = await requestHttpHook({
    ...request(url),
    resolve: () => Promise.resolve([LOOPBACK, { address: "127.0.0.2", family: 4 }]),
  });

  // assert
  assert.deepStrictEqual(reply, { status: 200, body: url.host });
});

test("ignores an answer returned after cancellation", async (t) => {
  // arrange
  const paths: string[] = [];
  const url = await listen(t, (incoming, response) => {
    paths.push(String(incoming.url));
    response.end();
  });
  url.hostname = "late.test";
  const controller = new AbortController();
  const lookup = new EventEmitter();
  const pending = requestHttpHook({
    ...request(url),
    signal: controller.signal,
    resolve: async () => {
      await once(lookup, "answer");
      return [LOOPBACK];
    },
  });

  // act
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  lookup.emit("answer");
  await new Promise<void>((resolve) => {
    setImmediate(resolve);
  });

  // assert
  assert.deepStrictEqual(paths, []);
  assert.deepStrictEqual(getEventListeners(controller.signal, "abort"), []);
});

test("rejects an empty address list", async () => {
  // arrange
  const url = new URL("http://empty.test/");

  // act & assert
  await assert.rejects(
    requestHttpHook({ ...request(url), resolve: () => Promise.resolve([]) }),
    /ENOTFOUND empty.test/,
  );
});

test("returns the lookup error when resolution throws", async () => {
  // arrange
  const url = new URL("https://broken.test/");

  // act & assert
  await assert.rejects(
    requestHttpHook({
      ...request(url),
      resolve: () => {
        throw new Error("getaddrinfo ENOTFOUND broken.test");
      },
    }),
    { message: "getaddrinfo ENOTFOUND broken.test" },
  );
});

async function splitReply(t: TestContext, limit: number): Promise<HttpHookRequest> {
  const bytes = Buffer.from("a🌊");
  const events = new EventEmitter();
  const url = await listen(t, (_, response) => {
    events.once("received", () => {
      response.end(bytes.subarray(3));
    });
    response.write(bytes.subarray(0, 3));
  });
  return {
    ...request(url),
    limit,
    collect: (stream, onError, bound) => {
      const reader = collectStreamText(stream, onError, bound);
      stream.once("data", () => {
        events.emit("received");
      });
      return reader;
    },
  };
}

test("reads a split UTF-8 character at the text limit", async (t) => {
  // arrange
  const options = await splitReply(t, 3);

  // act
  const reply = await requestHttpHook(options);

  // assert
  assert.deepStrictEqual(reply, { status: 200, body: "a🌊" });
});

test("rejects a split UTF-8 character across the text limit", async (t) => {
  // arrange
  const options = await splitReply(t, 2);

  // act & assert
  await assert.rejects(requestHttpHook(options), {
    message: "HTTP hook response exceeded the text limit",
  });
});

test("rejects a valid prefix of an oversized answer", async (t) => {
  // arrange
  const url = await listen(t, (_, response) => {
    response.write("{}overflow");
  });

  // act & assert
  await assert.rejects(requestHttpHook({ ...request(url), limit: 2 }), /limit/);
});

test("rejects a partial answer when the server disconnects", async (t) => {
  // arrange
  const url = await listen(t, (_, response) => {
    response.write("{}");
    response.socket?.end();
  });

  // act & assert
  await assert.rejects(requestHttpHook(request(url)), /aborted|reset|hang up/i);
});

test("ends the exchange when cancelled during the body", async (t) => {
  // arrange
  const controller = new AbortController();
  const url = await listen(t, (_, response) => {
    response.write("{}");
  });
  const options = request(url);

  // act & assert
  await assert.rejects(
    requestHttpHook({
      ...options,
      signal: controller.signal,
      collect: (stream, onError, bound) => {
        const reader = collectStreamText(stream, onError, bound);
        stream?.once("data", () => {
          controller.abort();
          setImmediate(() => {
            stream.emit("error", new Error("late reset"));
          });
        });
        return reader;
      },
    }),
    { name: "AbortError" },
  );
  assert.deepStrictEqual(getEventListeners(controller.signal, "abort"), []);
});

test("does not start a cancelled request", async () => {
  // arrange
  const url = new URL("http://cancelled.test/");

  // act & assert
  await assert.rejects(
    requestHttpHook({
      ...request(url),
      signal: AbortSignal.abort(),
      resolve: () => assert.fail("unexpected lookup"),
    }),
    { name: "AbortError" },
  );
});
