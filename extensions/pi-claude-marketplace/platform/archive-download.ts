import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { isDisallowedHost } from "./hosted-manifest-fetch.ts";

/** Compressed size limit for local bundles and remote archives. */
export const MAX_DOWNLOAD_BYTES = 256 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 120_000;
const BLOCKED_HEADERS = new Set([
  "host",
  "cookie",
  "cookie2",
  "forwarded",
  "origin",
  "referer",
  "user-agent",
  "via",
  "connection",
  "keep-alive",
  "content-length",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "expect",
  "x-real-ip",
  "x-client-ip",
  "client-ip",
  "true-client-ip",
  "cf-connecting-ip",
  "x-original-host",
  "x-host",
  "x-http-host-override",
  "x-original-url",
  "x-rewrite-url",
  "x-http-method",
  "x-http-method-override",
  "x-method-override",
]);

/** Entry headers apply only to the archive's origin. Helper output stays in memory. */
export interface ArchiveRequest {
  readonly url: string;
  readonly sha256?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly marketplaceHeaders?: Readonly<Record<string, string>>;
  readonly helperHeaders?: Readonly<Record<string, string>>;
}

class ArchiveError extends Error {}

/** Check the destination before asking for credentials and before each request. */
export function checkArchiveUrl(url: string, base?: URL): URL {
  const target = URL.parse(url, base);
  if (
    target?.protocol !== "https:" ||
    target.username ||
    target.password ||
    isDisallowedHost(target.hostname)
  ) {
    throw new ArchiveError("The plugin archive URL is not allowed.");
  }

  return target;
}

function archiveHeaders(request: ArchiveRequest): Headers {
  const headers = new Headers();
  for (const source of [request.marketplaceHeaders, request.headers, request.helperHeaders]) {
    for (const [name, content] of Object.entries(source ?? {})) {
      const key = name.toLowerCase();
      if (BLOCKED_HEADERS.has(key) || /^(x-forwarded-|proxy-|sec-)/.test(key)) {
        continue;
      }

      // Headers.set trims line breaks before validating the value.
      if (/[\r\n]/.test(content)) {
        throw new ArchiveError("Invalid plugin archive header.");
      }

      headers.set(key, content);
    }
  }

  return headers;
}

async function responseBody(
  target: URL,
  headers: Headers,
  signal: AbortSignal,
  limit: number,
  redirects = 0,
): Promise<ReadableStream<Uint8Array>> {
  signal.throwIfAborted();
  const response = await fetch(target.href, { redirect: "manual", signal, headers });
  if (response.ok && response.body && Number(response.headers.get("content-length")) <= limit) {
    return response.body;
  }

  await response.body?.cancel();
  const location = response.headers.get("location");
  if (!location || ![301, 302, 303, 307, 308].includes(response.status)) {
    throw new ArchiveError("The plugin archive response failed or exceeded the download limit.");
  }

  const next = checkArchiveUrl(location, target);
  if (redirects === MAX_REDIRECTS) {
    throw new ArchiveError("Too many plugin archive redirects.");
  }

  return responseBody(
    next,
    next.origin === target.origin ? headers : new Headers(),
    signal,
    limit,
    redirects + 1,
  );
}

async function* checkedBytes(body: ReadableStream<Uint8Array>, limit: number, sha256?: string) {
  const hash = createHash("sha256");
  let total = 0;
  for await (const chunk of body) {
    total += chunk.byteLength;
    if (total > limit) {
      throw new ArchiveError("The plugin archive exceeded the download limit.");
    }

    hash.update(chunk);
    yield chunk;
  }

  if (sha256 !== undefined && hash.digest("hex") !== sha256.toLowerCase()) {
    throw new ArchiveError("The plugin archive checksum does not match.");
  }
}

/** Download a ZIP into private staging. The caller removes staging on every exit. */
export async function downloadArchive(
  request: ArchiveRequest,
  work: string,
  cancellation?: AbortSignal,
  limit = MAX_DOWNLOAD_BYTES,
): Promise<string> {
  const deadline = AbortSignal.timeout(TIMEOUT_MS);
  const signal = cancellation ? AbortSignal.any([deadline, cancellation]) : deadline;
  const file = join(work, "plugin.zip");
  try {
    const body = await responseBody(
      checkArchiveUrl(request.url),
      archiveHeaders(request),
      signal,
      limit,
    );
    await writeFile(file, checkedBytes(body, limit, request.sha256), {
      flag: "wx",
      mode: 0o600,
      signal,
    });
    return file;
  } catch (error: unknown) {
    if (error instanceof ArchiveError) {
      throw error;
    }

    // Transport and header validation errors can contain credentials.
    throw new ArchiveError(
      signal.aborted
        ? "The plugin archive download stopped."
        : "Could not download the plugin archive.",
    );
  }
}
