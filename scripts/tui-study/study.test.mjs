import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { get } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { createStudy } from "./serve.mjs";

test("real PTY input, resize, bounded wait, recordings and cleanup", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "study-test-"));
  const candidate = path.join(root, "candidate.mjs");
  await writeFile(
    candidate,
    "process.stdout.write('READY');process.stdin.setRawMode(true);process.stdin.on('data',b=>process.stdout.write('INPUT:'+b));",
  );
  const study = await createStudy({ candidate, artifacts: path.join(root, "evidence") });
  const post = async (route, data) => {
    const response = await fetch(study.url + route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    assert.equal(response.status, 200, await response.clone().text());
    return response.json();
  };

  try {
    const viewer = await (await fetch(study.url)).text();
    const assetPaths = [...viewer.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(assetPaths.length, 2);
    for (const assetPath of assetPaths) {
      const asset = await fetch(new URL(assetPath, study.url));
      assert.equal(asset.status, 200);
      assert.ok((await asset.text()).length > 100);
    }

    const { id } = await post("/start", { kind: "candidate" });
    await post("/wait?id=" + id, { text: "READY" });
    await post("/resize?id=" + id, { columns: 44, rows: 16 });
    await post("/input?id=" + id, { text: "hello" });
    const snapshot = await post("/wait?id=" + id, { text: "INPUT:hello" });
    assert.equal(snapshot.columns, 44);
    assert.equal(snapshot.rows, 16);
    await post("/notes?id=" + id, { renderer: "fixture" });
    for (const invalid of [
      { text: "absent", timeoutMs: 30001 },
      { text: "absent", timeoutMs: 20 },
    ]) {
      const response = await fetch(study.url + "/wait?id=" + id, {
        method: "POST",
        body: JSON.stringify(invalid),
      });
      assert.equal(response.status, 400);
    }

    const capabilities = await (await fetch(study.url + "/capabilities")).json();
    assert.ok(capabilities.kinds.includes("candidate"));
    const deniedHostStatus = await new Promise((resolve, reject) => {
      get(study.url + "/capabilities", { headers: { Host: "evil.example" } }, (response) => {
        response.resume();
        resolve(response.statusCode);
      }).on("error", reject);
    });
    assert.equal(deniedHostStatus, 403);
    const invalid = await fetch(study.url + "/resize?id=" + id, {
      method: "POST",
      body: JSON.stringify({ columns: 0, rows: 16 }),
    });
    assert.equal(invalid.status, 400);
    const hostile = await fetch(study.url + "/screen?id=" + id, {
      headers: { Origin: "https://example.com" },
    });
    assert.equal(hostile.status, 403);
    await post("/stop?id=" + id, {});
    const recording = JSON.parse(await readFile(path.join(study.artifacts, id + ".json"), "utf8"));
    assert.equal(recording.metadata.renderer, "fixture");
    assert.equal(recording.exited, true);
    assert.ok(recording.events.some((event) => event.kind === "input" && event.text === "hello"));
    assert.equal((await fetch(study.url + "/screen?id=" + id)).status, 404);
  } finally {
    await study.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("failed start frees capacity and shutdown closes owned sessions", async () => {
  let closed = 0;
  const root = await mkdtemp(path.join(tmpdir(), "study-lifecycle-"));
  const study = await createStudy({
    artifacts: root,
    startSession: async (kind) => {
      if (kind === "failure") {
        throw new Error("fixture failure");
      }

      return {
        metadata: {},
        snapshot: async () => ({ events: [], lines: [] }),
        close: async () => {
          closed++;
          return { events: [], exited: true };
        },
      };
    },
  });
  try {
    const response = await fetch(study.url + "/start", {
      method: "POST",
      body: JSON.stringify({ kind: "failure" }),
    });
    assert.equal(response.status, 400);
    for (let i = 0; i < 4; i++) {
      assert.equal(
        (
          await fetch(study.url + "/start", {
            method: "POST",
            body: JSON.stringify({ kind: "pi" }),
          })
        ).status,
        200,
      );
    }

    assert.equal(
      (await fetch(study.url + "/start", { method: "POST", body: JSON.stringify({ kind: "pi" }) }))
        .status,
      400,
    );
  } finally {
    await study.close();
    await rm(root, { recursive: true, force: true });
  }

  assert.equal(closed, 4);
});

test("snapshot failure after allocation closes the adapter and frees the slot", async () => {
  let closed = 0;
  const root = await mkdtemp(path.join(tmpdir(), "study-start-failure-"));
  const study = await createStudy({
    artifacts: root,
    startSession: async () => ({
      metadata: {},
      snapshot: async () => {
        throw new Error("capture failed");
      },
      close: async () => {
        closed++;
      },
    }),
  });
  try {
    for (let i = 0; i < 6; i++) {
      const response = await fetch(study.url + "/start", {
        method: "POST",
        body: JSON.stringify({ kind: "pi" }),
      });
      assert.equal(response.status, 400);
      assert.match(await response.text(), /capture failed/);
    }

    assert.equal(closed, 6);
  } finally {
    await study.close();
    await rm(root, { recursive: true, force: true });
  }
});
