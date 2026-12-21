import assert from "node:assert/strict";
import { once, getEventListeners, EventEmitter } from "node:events";
import { createServer, type RequestListener } from "node:http";
import { getDefaultAutoSelectFamily, setDefaultAutoSelectFamily, Socket } from "node:net";
import { test, type TestContext } from "node:test";

import { collectStreamText } from "../../extensions/pi-claude-marketplace/bridges/hooks/stream-text.ts";
import { hookDestination } from "../../extensions/pi-claude-marketplace/domain/components/hooks/http-address.ts";
import {
  requestHttpHook,
  type HttpHookRequest,
} from "../../extensions/pi-claude-marketplace/platform/http-hook-request.ts";

async function listen(t: TestContext, respond: RequestListener, host = "127.0.0.1"): Promise<URL> {
  const server = createServer(respond);
  t.after(async () => {
    server.closeAllConnections();
    await server[Symbol.asyncDispose]();
  });
  server.listen(0, host);
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  return new URL(`http://127.0.0.1:${address.port}/hook?q=1#fragment`);
}

const LOOPBACK = { address: "127.0.0.1", family: 4 };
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
  test(`contacts ${host} directly even with a proxy`, async (t) => {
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
  const reply = await requestHttpHook(request(url));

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
