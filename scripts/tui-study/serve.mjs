/** Loopback-only terminal study API; no prototype is bundled. */
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import writeFileAtomic from "write-file-atomic";

import { validateTuiSize } from "../../features/lib/tui-screen.ts";

import { startSession } from "./session.mjs";

async function body(req) {
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 64000) {
      throw new Error("Request exceeds 64 KB");
    }
  }

  return JSON.parse(data || "{}");
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function createStudy(options = {}) {
  const artifacts = path.resolve(
    options.artifacts ?? (await mkdtemp(path.join(tmpdir(), "tui-study-evidence-"))),
  );
  await mkdir(artifacts, { recursive: true });
  const sessions = new Map();
  let starting = 0;
  let closing = false;
  const makeSession = options.startSession ?? startSession;
  const persist = async (session, snapshot) => {
    const recording = { schemaVersion: 1, metadata: session.metadata, ...snapshot };
    await writeFileAtomic(path.join(artifacts, `${session.id}.json`), JSON.stringify(recording));
    return recording;
  };

  const stop = async (session) => {
    session.stopping = true;
    await session.tail;
    const final = await session.adapter.close();
    try {
      await persist(session, final);
    } finally {
      sessions.delete(session.id);
    }
  };

  async function start(data) {
    if (closing || sessions.size + starting >= 4) {
      throw new Error("Terminal session limit reached");
    }

    starting++;
    let adapter, session;
    try {
      adapter = await makeSession(data.kind, { ...options, theme: data.theme });
      if (closing) {
        throw new Error("Study is closing");
      }

      const id = randomUUID();
      const metadata = {
        kind: data.kind,
        startedAt: new Date().toISOString(),
        renderer: "unrecorded: observe /tui in Claude and save notes",
        ...adapter.metadata,
      };
      session = { id, metadata, adapter, tail: Promise.resolve() };
      sessions.set(id, session);
      await persist(session, await adapter.snapshot());
      return { id, ...metadata };
    } catch (error) {
      if (session) {
        sessions.delete(session.id);
      }

      await adapter?.close();
      throw error;
    } finally {
      starting--;
    }
  }

  async function waitForText(session, data) {
    if (typeof data.text !== "string") {
      throw new Error("Expected wait text");
    }

    const timeout = data.timeoutMs ?? 10000;
    if (!Number.isInteger(timeout) || timeout < 1 || timeout > 30000) {
      throw new Error("Wait timeout must be 1-30000 ms");
    }

    const deadline = Date.now() + timeout;
    while (!(await session.adapter.snapshot()).lines.join("\n").includes(data.text)) {
      if (Date.now() >= deadline) {
        throw new Error(`Timed out waiting for ${data.text}`);
      }

      await delay(50);
    }
  }

  async function operation(route, session, data) {
    if (route === "/input") {
      if (typeof data.text !== "string" || data.text.length > 16000) {
        throw new Error("Expected at most 16000 input characters");
      }

      session.adapter.input(data.text);
    } else if (route === "/resize") {
      validateTuiSize(data.columns, data.rows);
      await session.adapter.resize(data.columns, data.rows);
    } else if (route === "/notes") {
      if (typeof data.renderer !== "string" || data.renderer.length > 200) {
        throw new Error("Expected renderer note");
      }

      session.metadata.renderer = data.renderer;
    } else if (route === "/wait") {
      await waitForText(session, data);
    } else {
      throw new Error("Unknown operation");
    }

    return persist(session, await session.adapter.snapshot());
  }

  const assets = new Map([
    ["/", new URL("./viewer.html", import.meta.url)],
    ["/node_modules/@xterm/xterm/lib/xterm.js", import.meta.resolve("@xterm/xterm")],
    ["/node_modules/@xterm/xterm/css/xterm.css", import.meta.resolve("@xterm/xterm/css/xterm.css")],
  ]);
  async function stream(req, res, session) {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    let done = false,
      offset = 0;
    req.on("close", () => {
      done = true;
    });
    while (!done && !session.stopping && !closing) {
      const snapshot = await session.adapter.snapshot();
      for (const event of snapshot.events.slice(offset)) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }

      offset = snapshot.events.length;
      await delay(100);
    }

    res.end();
  }

  const capabilities = {
    kinds: ["pi"],
    isolation: {
      claude: "macOS sandbox-exec, validated before launch",
      pi: "disposable model-free fixture",
      candidate: "trusted local code with disposable HOME; not OS sandboxed",
    },
  };
  if (process.platform === "darwin") {
    capabilities.kinds.push("claude");
  }

  if (options.candidate) {
    capabilities.kinds.push("candidate");
  }

  async function route(req, res, url) {
    if (req.method === "GET" && url.pathname === "/capabilities") {
      res.end(JSON.stringify(capabilities));
      return;
    }

    if (req.method === "GET" && assets.has(url.pathname)) {
      const mime = {
        "/": "text/html",
        "/node_modules/@xterm/xterm/lib/xterm.js": "text/javascript",
        "/node_modules/@xterm/xterm/css/xterm.css": "text/css",
      };
      res.setHeader("Content-Type", mime[url.pathname]);
      res.end(await readFile(fileURLToPath(assets.get(url.pathname))));
      return;
    }

    if (req.method === "POST" && url.pathname === "/start") {
      res.end(JSON.stringify(await start(await body(req))));
      return;
    }

    await routeSession(req, res, url);
  }

  async function routeSession(req, res, url) {
    const session = sessions.get(url.searchParams.get("id"));
    if (!session || session.stopping) {
      res.writeHead(404);
      res.end("Unknown session");
      return;
    }

    if (req.method === "GET" && url.pathname === "/events") {
      await stream(req, res, session);
      return;
    }

    if (req.method === "GET" && ["/screen", "/recording"].includes(url.pathname)) {
      const pending = session.tail.then(async () =>
        persist(session, await session.adapter.snapshot()),
      );
      session.tail = pending.catch(() => {});
      const recording = await pending;
      if (url.pathname === "/screen") {
        delete recording.events;
      }

      res.end(JSON.stringify(recording));
      return;
    }

    if (req.method !== "POST") {
      res.writeHead(404);
      res.end();
      return;
    }

    if (url.pathname === "/stop") {
      await stop(session);
      res.end(JSON.stringify({ stopped: true }));
      return;
    }

    const data = await body(req);
    const pending = session.tail.then(() => operation(url.pathname, session, data));
    session.tail = pending.catch(() => {});
    res.end(JSON.stringify(await pending));
  }

  const server = createServer(async (req, res) => {
    const host = `127.0.0.1:${server.address().port}`;
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== `http://${host}`)
    ) {
      res.writeHead(403);
      res.end("Local study only");
      return;
    }

    res.setHeader("Content-Type", "application/json");
    try {
      await route(req, res, new URL(req.url, `http://${host}`));
    } catch (error) {
      if (!res.headersSent) {
        res.writeHead(400);
      }

      res.end(JSON.stringify({ error: error.message }));
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port ?? 0, "127.0.0.1", resolve);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    artifacts,
    async close() {
      closing = true;
      while (starting) {
        await delay(50);
      }

      const results = await Promise.allSettled([...sessions.values()].map(stop));
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeIdleConnections();
      });
      const failures = results.filter((result) => result.status === "rejected");
      if (failures.length) {
        throw new AggregateError(
          failures.map((result) => result.reason),
          "Study cleanup failed",
        );
      }
    },
  };
}
