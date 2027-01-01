import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

import {
  checkArchiveUrl,
  downloadArchive,
} from "../../extensions/pi-claude-marketplace/platform/archive-download.ts";

import type { TestContext } from "node:test";

describe("checkArchiveUrl", () => {
  test("refuses a loopback archive before asking for credentials", () => {
    // arrange
    const url = "https://localhost/private.zip?token=secret";

    // act & assert
    assert.throws(() => checkArchiveUrl(url), new Error("The plugin archive URL is not allowed."));
  });
});

const URL_A = "https://a.example/plugin.zip?token=secret";
const URL_B = "https://b.example/plugin.zip";
const ZIP = Buffer.from([80, 75, 5, 6, ...Array<number>(18).fill(0)]);

async function staging(t: TestContext) {
  const work = await mkdtemp(join(tmpdir(), "archive-download-"));
  t.after(() => rm(work, { recursive: true, force: true }));
  return work;
}

function redirect(location: string) {
  return new Response(null, { status: 302, headers: { location } });
}

function serve(t: TestContext, ...responses: Response[]) {
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", (url: string, init: RequestInit) => {
    requests.push(new Request(url, init));
    const response = responses.shift();
    assert.ok(response);
    return Promise.resolve(response);
  });
  return requests;
}

describe("downloadArchive", () => {
  test("sends approved headers on the first origin and drops them permanently on a redirect", async (t) => {
    // arrange
    const work = await staging(t);
    const marketplaceHeaders = {
      authorization: "registry",
      "X-Registry": "keep",
      "X-ENTRY": "old",
      cookie: "bad",
    };
    const headers = {
      Host: "bad",
      cOoKiE: "bad",
      "X-Forwarded-Port": "bad",
      "Sec-Test": "bad",
      "User-Agent": "bad",
      Authorization: "old",
      "X-Entry": "keep",
    };
    const helperHeaders = { authorization: "fresh", "x-forwarded-for": "bad", "X-Real-IP": "bad" };
    const sha256 = createHash("sha256").update(ZIP).digest("hex").toUpperCase();
    const requests = serve(
      t,
      redirect("/same"),
      redirect(URL_B),
      redirect(URL_A),
      new Response(ZIP, { headers: { "Content-Length": String(ZIP.length) } }),
    );

    // act
    const file = await downloadArchive(
      { url: URL_A, marketplaceHeaders, headers, helperHeaders, sha256 },
      work,
      undefined,
      ZIP.length,
    );

    // assert
    assert.deepStrictEqual(await readFile(file), ZIP);
    const approved = { authorization: "fresh", "x-entry": "keep", "x-registry": "keep" };
    assert.deepStrictEqual(
      requests.map((request) => [
        request.url,
        request.method,
        request.redirect,
        Object.fromEntries(request.headers),
        request.body,
      ]),
      [
        [URL_A, "GET", "manual", approved, null],
        ["https://a.example/same", "GET", "manual", approved, null],
        [URL_B, "GET", "manual", {}, null],
        [URL_A, "GET", "manual", {}, null],
      ],
    );
  });

  for (const url of [
    "broken",
    "http://host.example",
    "https://name:pass@host.example",
    "https://name@host.example",
    "https://:pass@host.example",
    "https://[::1]/",
  ]) {
    test(`sends no request to ${url}`, async (t) => {
      // arrange
      const work = await staging(t);
      const requests = serve(t);

      // act
      await assert.rejects(
        downloadArchive({ url }, work),
        new Error("The plugin archive URL is not allowed."),
      );

      // assert
      assert.deepStrictEqual(requests, []);
    });
  }

  test("cancels a redirect to a private host before sending another request", async (t) => {
    // arrange
    const work = await staging(t);
    const response = new Response("unused", {
      status: 307,
      headers: { location: "https://metadata.google.internal" },
    });
    const requests = serve(t, response);

    // act
    await assert.rejects(
      downloadArchive({ url: URL_A }, work),
      new Error("The plugin archive URL is not allowed."),
    );

    // assert
    assert.strictEqual(response.bodyUsed, true);
    assert.deepStrictEqual(
      requests.map((request) => request.url),
      [URL_A],
    );
  });

  test("allows five redirects within a single two-minute deadline", async (t) => {
    // arrange
    const work = await staging(t);
    const timeoutSpy = t.mock.method(AbortSignal, "timeout");
    serve(t, ...Array.from({ length: 5 }, () => redirect("/same")), new Response(ZIP));

    // act
    const file = await downloadArchive({ url: URL_A }, work);

    // assert
    assert.deepStrictEqual(await readFile(file), ZIP);
    assert.deepStrictEqual(
      timeoutSpy.mock.calls.map((call) => call.arguments),
      [[120_000]],
    );
  });

  test("stops at the sixth redirect", async (t) => {
    // arrange
    const work = await staging(t);
    serve(t, ...Array.from({ length: 6 }, () => redirect("/same")), new Response(ZIP));

    // act & assert
    await assert.rejects(
      downloadArchive({ url: URL_A }, work),
      new Error("Too many plugin archive redirects."),
    );
  });

  test("refuses a checksum mismatch", async (t) => {
    // arrange
    const work = await staging(t);
    serve(t, new Response(ZIP));

    // act & assert
    await assert.rejects(
      downloadArchive({ url: URL_A, sha256: "0".repeat(64) }, work),
      new Error("The plugin archive checksum does not match."),
    );
  });

  for (const [name, response] of [
    [
      "a declared size over 256 MiB",
      () => new Response(ZIP, { headers: { "content-length": String(256 * 1024 * 1024 + 1) } }),
    ],
    ["a missing body", () => new Response(null)],
    ["an HTTP error", () => new Response("secret", { status: 400, headers: { location: URL_B } })],
  ] as const) {
    test(`rejects ${name}`, async (t) => {
      // arrange
      const work = await staging(t);
      serve(t, response());

      // act & assert
      await assert.rejects(
        downloadArchive({ url: URL_A }, work),
        new Error("The plugin archive response failed or exceeded the download limit."),
      );
    });
  }

  test("refuses an undeclared overrun", async (t) => {
    // arrange
    const work = await staging(t);
    serve(t, new Response(ZIP));

    // act & assert
    await assert.rejects(
      downloadArchive({ url: URL_A }, work, undefined, ZIP.length - 1),
      new Error("The plugin archive exceeded the download limit."),
    );
  });

  test("masks a body error that includes the signed URL", async (t) => {
    // arrange
    const work = await staging(t);
    const body = new ReadableStream({
      start(controller) {
        controller.error(new Error(URL_A));
      },
    });
    serve(t, new Response(body));

    // act & assert
    await assert.rejects(
      downloadArchive({ url: URL_A }, work),
      new Error("Could not download the plugin archive."),
    );
  });

  test("stops before the first request on cancellation", async (t) => {
    // arrange
    const work = await staging(t);
    const requests = serve(t);

    // act
    await assert.rejects(
      downloadArchive({ url: URL_A }, work, AbortSignal.abort(new Error(URL_A))),
      new Error("The plugin archive download stopped."),
    );

    // assert
    assert.deepStrictEqual(requests, []);
  });

  for (const [name, headers, message] of [
    ["an illegal name", { "invalid name": "secret" }, "Could not download the plugin archive."],
    ["a line break", { "X-Test": "secret\n" }, "Invalid plugin archive header."],
  ] as const) {
    test(`refuses a header with ${name} before the request`, async (t) => {
      // arrange
      const work = await staging(t);
      const requests = serve(t);

      // act
      await assert.rejects(downloadArchive({ url: URL_A, headers }, work), new Error(message));

      // assert
      assert.deepStrictEqual(requests, []);
    });
  }
});
