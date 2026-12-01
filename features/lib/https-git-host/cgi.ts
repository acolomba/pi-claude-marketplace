/**
 * @fileoverview The bridge to `git http-backend`: the CGI environment, the
 * spawn, and the response parser.
 *
 * The host buffers each request body before it runs the CGI, so a chunked
 * request still gets a `CONTENT_LENGTH`. The CGI runs with the suite's
 * hermetic git environment and nothing from the worker's own (DRV-03).
 *
 * A SHA-want policy decides whether the backend serves a want of a commit
 * that no ref advertises (SG-HRN-02). Its upload-pack settings reach the
 * backend as `-c` arguments of `git http-backend`, so no `GIT_CONFIG_*`
 * variable is ever in a CGI environment (DRV-03).
 *
 * D-SG-40: the host serves partial clones under either policy, as GitHub
 * does: it honors a clone's `--filter=blob:none`, and a later fetch of the
 * files the clone lacks gets them.
 */

import { spawn } from "node:child_process";

import { hermeticGitEnvironment } from "../hermetic-git.ts";

import type { ChildProcess } from "node:child_process";
import type { IncomingHttpHeaders } from "node:http";

/** One buffered request to the git host. */
export interface CgiRequest {
  readonly method: string;
  readonly url: URL;
  readonly headers: IncomingHttpHeaders;
  readonly body: Buffer;
}

/** The parsed output of `git http-backend`. */
export interface CgiResponse {
  readonly status: number;
  readonly headers: ReadonlyArray<readonly [string, string]>;
  readonly body: Buffer;
}

/**
 * How the backend treats a want of a commit that no ref advertises (SG-HRN-02).
 * `"allow-reachable"` serves a want of any commit a ref reaches, as GitHub
 * does: protocol v2 serves any want, and a protocol v0 client gets
 * `uploadpack.allowReachableSHA1InWant`. `"refuse"` serves protocol v0 with
 * neither allow key, so a fetch by SHA fails and a caller can drive its
 * fallback.
 */
export type ShaWantPolicy = "allow-reachable" | "refuse";

/**
 * Returns the arguments of the git that runs `git http-backend` under
 * `policy`: its upload-pack settings as `-c` arguments, then `http-backend`.
 * D-SG-40: both policies allow a blob filter.
 */
export function httpBackendArguments(policy: ShaWantPolicy): string[] {
  switch (policy) {
    case "allow-reachable":
      return [
        "-c",
        "uploadpack.allowReachableSHA1InWant=true",
        "-c",
        "uploadpack.allowFilter=true",
        "http-backend",
      ];
    case "refuse":
      return [
        "-c",
        "uploadpack.allowReachableSHA1InWant=false",
        "-c",
        "uploadpack.allowAnySHA1InWant=false",
        "-c",
        "uploadpack.allowFilter=true",
        "http-backend",
      ];
  }
}

function optionalHeader(headers: IncomingHttpHeaders, name: string): string | undefined {
  const value = headers[name];
  return value === undefined ? undefined : String(value);
}

/**
 * Returns the CGI environment of `request` for a backend that serves the
 * repositories under `projectRoot` and runs with the HOME `home`. Under the
 * `"refuse"` policy it passes no `GIT_PROTOCOL`, so the backend answers
 * protocol v0, because protocol v2 ignores both SHA-want allow keys.
 */
export function cgiEnvironment(
  request: CgiRequest,
  projectRoot: string,
  home: string,
  policy: ShaWantPolicy = "allow-reachable",
): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {
    ...hermeticGitEnvironment(home),
    GIT_PROJECT_ROOT: projectRoot,
    // Without it the backend refuses every repository that lacks an export marker.
    GIT_HTTP_EXPORT_ALL: "1",
    PATH_INFO: decodeURIComponent(request.url.pathname),
    QUERY_STRING: request.url.search.slice(1),
    REQUEST_METHOD: request.method,
    CONTENT_TYPE: optionalHeader(request.headers, "content-type") ?? "",
    CONTENT_LENGTH: String(request.body.length),
  };
  const protocol = optionalHeader(request.headers, "git-protocol");
  if (protocol !== undefined && policy === "allow-reachable") {
    environment.GIT_PROTOCOL = protocol;
  }

  const encoding = optionalHeader(request.headers, "content-encoding");
  if (encoding !== undefined) {
    environment.HTTP_CONTENT_ENCODING = encoding;
  }

  return environment;
}

// Where the header block of `output` ends and how long its blank line is, or undefined without one.
function findHeaderBlockEnd(
  output: Buffer,
): { readonly end: number; readonly gap: number } | undefined {
  const crlf = output.indexOf("\r\n\r\n");
  const lf = output.indexOf("\n\n");
  if (crlf !== -1 && (lf === -1 || crlf < lf)) {
    return { end: crlf, gap: 4 };
  }

  return lf === -1 ? undefined : { end: lf, gap: 2 };
}

function headerBlockEnd(output: Buffer): { readonly end: number; readonly gap: number } {
  const found = findHeaderBlockEnd(output);
  if (found === undefined) {
    throw new Error("the CGI response has no blank line after its headers");
  }

  return found;
}

function headerLine(line: string): readonly [string, string] {
  const colon = line.indexOf(":");
  if (colon === -1) {
    throw new Error(`the CGI response header "${line}" has no colon`);
  }

  return [line.slice(0, colon), line.slice(colon + 1).trim()];
}

// Node refuses to send a status outside 100-999. The value may carry a reason
// phrase (`404 Not Found`), so `Number.parseInt` reads its leading digits.
function statusCode(value: string): number {
  const status = Number.parseInt(value, 10);
  if (!Number.isInteger(status) || status < 100 || status > 999) {
    throw new Error(`the CGI response status "${value}" is not an HTTP status`);
  }

  return status;
}

/**
 * Parses the output of `git http-backend`: the status from its `Status`
 * header, 200 when absent, the other headers, and the bytes after the first
 * blank line as the body, never decoded. Throws on a status that is not a
 * number from 100 to 999.
 */
export function parseCgiResponse(output: Buffer): CgiResponse {
  const { end, gap } = headerBlockEnd(output);
  const lines = output
    .subarray(0, end)
    .toString("latin1")
    .split(/\r?\n/)
    .filter((line) => line !== "");
  let status = 200;
  const headers: Array<readonly [string, string]> = [];
  for (const [name, value] of lines.map((line) => headerLine(line))) {
    if (name.toLowerCase() === "status") {
      status = statusCode(value);
    } else {
      headers.push([name, value]);
    }
  }

  return { status, headers, body: output.subarray(end + gap) };
}

/**
 * Runs git with `args`, the arguments `httpBackendArguments` returns, and with
 * `env`, writes `body` to it, and resolves with everything it prints. Hands
 * the child to `track` first, so the host can kill it. It also resolves when
 * the backend exits non-zero after it printed a whole header block: upload-pack
 * writes its own error packet, such as `ERR upload-pack: not our ref <sha>`,
 * then exits non-zero, and the client must see git's answer, not a 500 the
 * host made up (SG-HRN-02). Rejects with the exit code and stderr when it
 * exits non-zero without a whole header block, and when a signal ends it.
 */
export function runHttpBackend(
  args: readonly string[],
  env: NodeJS.ProcessEnv,
  body: Buffer,
  track: (child: ChildProcess) => void,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, { env, stdio: ["pipe", "pipe", "pipe"] });
    track(child);
    const chunks: Buffer[] = [];
    let stderr = "";
    child.on("error", reject);
    // A backend that needs no body may exit before it reads stdin; its exit code decides.
    child.stdin.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code !== "EPIPE") {
        reject(error);
      }
    });
    child.stdout.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("close", (code) => {
      const output = Buffer.concat(chunks);
      if (code === 0 || (code !== null && findHeaderBlockEnd(output) !== undefined)) {
        resolve(output);
      } else {
        reject(new Error(`git http-backend exited ${code ?? "on a signal"}: ${stderr}`));
      }
    });
    child.stdin.end(body);
  });
}
