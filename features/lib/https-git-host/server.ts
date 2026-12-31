/**
 * @fileoverview The loopback HTTPS git host that git marketplace sources clone from.
 *
 * Pi reads its CA file and the git host's port once, when it starts, so each
 * worker starts one host before its Pi and keeps it for the run (HOST-01,
 * HOST-02). The host makes its own certificate at start, binds `127.0.0.1`
 * only, and serves the bare repositories under `repositories/<owner>/`
 * through `git http-backend`. The owner is `acme` unless a caller names
 * another, such as `anthropics` for the official marketplace. It records
 * every request in arrival order with the status it answered, and counts
 * connections, so a scenario can state the exact traffic of a command
 * (HOST-04). A scenario can arm one repository to answer an error status, to
 * drop the connection, to require one credential, or to refuse a fetch by
 * SHA, and the other repositories keep serving (HOST-03, SG-HRN-02). An arm
 * lasts until it is disarmed or the host is reset. The host also serves the
 * catalog files of hosted marketplaces, such as `/acme/tools/marketplace.json`,
 * from memory, and an arm of `owner/directory` applies to the files under
 * `/owner/directory/` too. Before each scenario the run resets it to an empty
 * host with no arm and no file.
 */

// fallow-ignore-file unused-class-member -- step definitions and harness modules reach an instance through a scenario world field or an interface type, and fallow does not resolve such a receiver to this class.

import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdir, readdir, readFile, rm, stat } from "node:fs/promises";
import { createServer } from "node:https";
import path from "node:path";
import { promisify } from "node:util";

import { hostVariables } from "../child-environment.ts";

import { cgiEnvironment, httpBackendArguments, parseCgiResponse, runHttpBackend } from "./cgi.ts";

import type { CgiResponse, ShaWantPolicy } from "./cgi.ts";
import type { ChildProcess } from "node:child_process";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Server } from "node:https";

const execFileAsync = promisify(execFile);

const DEFAULT_OWNER = "acme";

// A one-day P-256 certificate for the loopback address the host binds. It
// also names `github.com`: a system git that reaches the host through the
// harness CONNECT proxy keeps `github.com` as its request host inside the
// tunnel, so it verifies the host under that name (D-BG-01).
const CERTIFICATE_ARGUMENTS = [
  "req",
  "-x509",
  "-newkey",
  "ec",
  "-pkeyopt",
  "ec_paramgen_curve:prime256v1",
  "-nodes",
  "-keyout",
  "key.pem",
  "-out",
  "cert.pem",
  "-days",
  "1",
  "-subj",
  "/CN=127.0.0.1",
  "-addext",
  "subjectAltName=IP:127.0.0.1,DNS:github.com",
];

const ARMED_STATUSES = [403, 404, 500, 502, 503] as const;

/** An error status an armed repository answers. */
export type ArmedStatus = (typeof ARMED_STATUSES)[number];

/**
 * How an armed repository fails until it is disarmed or the host is reset
 * (HOST-03): it answers an error status, drops the connection on every
 * request, answers 401 to every request that does not carry one user and
 * password, answers 302 to a location, or holds the response open. A `hold`
 * arm answers what it held once the repository is disarmed. A
 * `refuse-sha-want` arm serves the repository with protocol v0 and no SHA
 * wants, so a fetch of a commit by its SHA fails and a caller can drive its
 * fallback, while a clone and a fetch of a ref still serve (SG-HRN-02).
 */
export type GitHostArm =
  | { readonly kind: "status"; readonly status: ArmedStatus }
  | { readonly kind: "drop" }
  | { readonly kind: "hold" }
  | { readonly kind: "hold-git-body" }
  | { readonly kind: "credential"; readonly user: string; readonly password: string }
  | { readonly kind: "invalid-response" }
  | { readonly kind: "redirect"; readonly location: string }
  | { readonly kind: "refuse-sha-want" };

/** Returns `status` as an armed status, throwing on a status the host cannot be armed with. */
export function armedStatus(status: number): ArmedStatus {
  const armed = ARMED_STATUSES.find((candidate) => candidate === status);
  if (armed === undefined) {
    throw new Error(
      `the git host cannot be armed to answer ${status}; expected one of ${ARMED_STATUSES.join(", ")}`,
    );
  }

  return armed;
}

/** One request the host received: its path with the query, as sent. */
export interface GitHostRequest {
  readonly method: string;
  readonly path: string;
  /**
   * The status the host answered, `dropped` when the host destroyed the
   * connection, by an arm or after a failure, or `pending` while the answer
   * is open.
   */
  readonly status: number | "pending" | "dropped";
}

/**
 * One request the host received, with the headers it carried: its path with
 * the query, and each header by its lower-case name, a repeated header's
 * values joined with `, ` (SG-AUTH-01).
 */
export interface GitHostRequestHeaders {
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
}

/** The host's request and connection counts at one moment. */
export interface RequestWindow {
  readonly requests: number;
  readonly connections: number;
}

/** The requests and the connection count since a window opened. */
export interface GitHostTraffic {
  readonly requests: readonly GitHostRequest[];
  readonly connections: number;
}

/** Everything the host holds, which the run checks is empty before each scenario. */
export interface GitHostSnapshot {
  readonly repositories: readonly string[];
  /** The served catalog files as decoded paths, such as `/acme/tools/marketplace.json`, sorted. */
  readonly files: readonly string[];
  /** The armed repositories as `owner/directory`, in arming order. */
  readonly arms: readonly string[];
  readonly requests: readonly GitHostRequest[];
  readonly connections: number;
  readonly children: number;
}

interface LoggedRequest {
  readonly method: string;
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  status: number | "pending" | "dropped";
}

function copyRequest(request: LoggedRequest): GitHostRequest {
  return { method: request.method, path: request.path, status: request.status };
}

// The headers of `req`, one string each, a repeated header's values joined.
function headersOf(req: IncomingMessage): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(req.headers)) {
    if (value !== undefined) {
      headers[name] = Array.isArray(value) ? value.join(", ") : value;
    }
  }

  return headers;
}

function listen(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", reject);
      const address = server.address();
      if (address === null || typeof address === "string") {
        reject(new Error("the git host has no TCP address"));
        return;
      }

      resolve(address.port);
    });
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error === undefined) {
        resolve();
      } else {
        reject(error);
      }
    });
  });
}

async function listRepositories(root: string): Promise<string[]> {
  const owners = await readdir(root);
  const repositories = await Promise.all(
    owners.map(async (owner) =>
      (await readdir(path.join(root, owner))).map((name) => `${owner}/${name}`),
    ),
  );
  return repositories.flat().sort();
}

/**
 * Returns the path the CGI serves for the request path `requestPath`: its
 * pathname, URL-resolved against `origin` and decoded, or undefined when it
 * does not decode.
 */
function servedPath(requestPath: string, origin: string): string | undefined {
  try {
    return decodeURIComponent(new URL(requestPath, origin).pathname);
  } catch {
    return undefined;
  }
}

/** Returns the key the arms use for the repository `directory` of `owner`. */
function repositoryKey(directory: string, owner: string): string {
  return `${owner}/${directory}`;
}

/** Returns the decoded path the host serves the file `file` of `directory` of `owner` at. */
function filePath(directory: string, file: string, owner: string): string {
  return `/${repositoryKey(directory, owner)}/${file}`;
}

/**
 * Returns the arm of the repository that `served` belongs to: a decoded path
 * the CGI serves, under `/<owner>/<directory>/` or `/<owner>/<directory>.git/`.
 */
function armFor(arms: ReadonlyMap<string, GitHostArm>, served: string): GitHostArm | undefined {
  for (const [key, arm] of arms) {
    const prefix = `/${key}`;
    if (served.startsWith(`${prefix}/`) || served.startsWith(`${prefix}.git/`)) {
      return arm;
    }
  }

  return undefined;
}

/** Returns the `Authorization` header value that carries `user` and `password`. */
function basicAuthorization(user: string, password: string): string {
  const token = Buffer.from(`${user}:${password}`).toString("base64");
  return `Basic ${token}`;
}

/**
 * Answers a request of an armed repository the way the arm fails, and returns
 * whether it did. A `drop` arm destroys the socket before any answer. A
 * `credential` arm lets a request with its credential through to the CGI;
 * it compares the header in memory, and the log keeps only the status
 * (HOST-04). A `redirect` arm answers 302 to its location, and lets the
 * request for the location's own path through, so a redirect inside the arm's
 * directory ends. A `refuse-sha-want` arm lets every request through, and the
 * CGI serves it under the refuse policy.
 */
function failArmed(
  arm: Exclude<GitHostArm, { readonly kind: "hold" }>,
  logged: LoggedRequest,
  req: IncomingMessage,
  res: ServerResponse,
  served: string,
): boolean {
  switch (arm.kind) {
    case "drop":
      logged.status = "dropped";
      req.socket.destroy();
      return true;
    case "hold-git-body": {
      res.writeHead(200, { "Content-Type": "application/x-git-upload-pack-advertisement" });
      // An unfinished packet keeps git waiting; bytes prevent the HTTP idle timeout.
      res.write("ffff");
      const heartbeat = setInterval(() => {
        res.write("0");
      }, 1_000);
      heartbeat.unref();
      res.once("close", () => {
        clearInterval(heartbeat);
      });
      return true;
    }

    case "status":
      logged.status = arm.status;
      res.statusCode = arm.status;
      res.end();
      return true;
    case "credential":
      if (req.headers.authorization === basicAuthorization(arm.user, arm.password)) {
        return false;
      }

      logged.status = 401;
      res.writeHead(401, { "WWW-Authenticate": 'Basic realm="git host"' });
      res.end();
      return true;
    case "invalid-response":
      logged.status = 200;
      res.writeHead(200, { "Content-Type": "application/x-git-upload-pack-advertisement" });
      res.end("this is not a git smart-http response\n");
      return true;
    case "redirect":
      if (servedPath(arm.location, `https://${req.headers.host ?? ""}`) === served) {
        return false;
      }

      logged.status = 302;
      res.writeHead(302, { location: arm.location });
      res.end();
      return true;
    case "refuse-sha-want":
      return false;
  }
}

/** Returns the SHA-want policy the CGI serves a request of a repository armed with `arm` under. */
function shaWantPolicy(arm: GitHostArm | undefined): ShaWantPolicy {
  return arm?.kind === "refuse-sha-want" ? "refuse" : "allow-reachable";
}

function writeResponse(res: ServerResponse, response: CgiResponse): void {
  res.statusCode = response.status;
  for (const [name, value] of response.headers) {
    res.appendHeader(name, value);
  }

  res.end(response.body);
}

/** Answers a served catalog file with 200 and its bytes, and logs it. */
function answerFile(logged: LoggedRequest, bytes: Buffer, res: ServerResponse): void {
  logged.status = 200;
  res.writeHead(200, {
    "content-type": "application/json",
    "content-length": bytes.length,
  });
  res.end(bytes);
}

/**
 * Answers 500 with no header the CGI set, and logs it. A response whose
 * headers went out already can only be cut off, and logs as dropped.
 */
function answerServerError(logged: LoggedRequest, res: ServerResponse): void {
  if (res.headersSent) {
    logged.status = "dropped";
    res.destroy();
    return;
  }

  logged.status = 500;
  for (const name of res.getHeaderNames()) {
    res.removeHeader(name);
  }

  res.statusCode = 500;
  res.end();
}

/**
 * The loopback HTTPS git host. Start one with `HttpsGitHost.start()`, publish
 * bare repositories at `repositoryPath()`, and call `reset()` between
 * scenarios and `close()` at the end of the run.
 */
export class HttpsGitHost {
  /** The `127.0.0.1:<port>` the host listens on. */
  readonly address: string;
  /** The certificate Pi trusts the host through. */
  readonly certificatePath: string;
  /**
   * The key of that certificate, which another loopback stand-in may serve
   * with, so Pi needs no second CA file (D-BG-03).
   */
  readonly keyPath: string;
  /** The scratch HOME of every git that writes the repositories the host serves. */
  readonly gitHome: string;
  /** The owner a repository is served under when a caller names none. */
  readonly defaultOwner = DEFAULT_OWNER;
  /**
   * The directory that holds the served bare repositories as
   * `<owner>/<directory>.git`, so the SSH stand-in can serve the same ones.
   */
  readonly repositoriesRoot: string;
  private readonly server: Server;
  private readonly log: LoggedRequest[] = [];
  private readonly children = new Set<ChildProcess>();
  private readonly arms = new Map<string, GitHostArm>();
  /** The requests that a `hold` arm keeps, with ways to serve or cancel each one. */
  private held: {
    readonly served: string;
    readonly serve: () => void;
    readonly cancel: () => void;
  }[] = [];
  private readonly files = new Map<string, Buffer>();
  private readonly requestWaiters = new Set<() => void>();
  private readonly requestStatusWaiters = new Set<() => void>();
  private connections = 0;

  private constructor(root: string, server: Server, port: number) {
    this.address = `127.0.0.1:${port}`;
    this.certificatePath = path.join(root, "cert.pem");
    this.keyPath = path.join(root, "key.pem");
    this.gitHome = path.join(root, "home");
    this.repositoriesRoot = path.join(root, "repositories");
    this.server = server;
    server.on("connection", () => {
      this.connections += 1;
    });
    server.on("request", (req: IncomingMessage, res: ServerResponse) => {
      this.receive(req, res);
    });
  }

  /** Makes a certificate under `root`, then starts a host that serves from there. */
  static async start(root: string): Promise<HttpsGitHost> {
    await mkdir(path.join(root, "repositories"), { recursive: true });
    await mkdir(path.join(root, "home"), { recursive: true });
    await execFileAsync("openssl", CERTIFICATE_ARGUMENTS, {
      cwd: root,
      env: hostVariables(["PATH"]),
    });
    const [key, cert] = await Promise.all([
      readFile(path.join(root, "key.pem")),
      readFile(path.join(root, "cert.pem")),
    ]);
    const server = createServer({ key, cert });
    const port = await listen(server);
    return new HttpsGitHost(root, server, port);
  }

  /** Returns the bare repository the host serves as `<owner>/<directory>.git`. */
  repositoryPath(directory: string, owner = DEFAULT_OWNER): string {
    return path.join(this.repositoriesRoot, owner, `${directory}.git`);
  }

  /** Returns the URL a user types to clone the repository `directory` of `owner`. */
  repositoryUrl(directory: string, owner = DEFAULT_OWNER): string {
    return `https://${this.address}/${owner}/${directory}.git`;
  }

  /**
   * Returns the `owner/repo` shorthand a user types for the repository
   * `directory` of `owner`. The GitHub base override sends it to this host as
   * the path that `repositoryUrl` names.
   */
  repositoryShorthand(directory: string, owner = DEFAULT_OWNER): string {
    return `${owner}/${directory}`;
  }

  /** Serves `bytes` as the file `file` of `directory` of `owner`, replacing any bytes served there. */
  serveFile(directory: string, file: string, bytes: Buffer, owner = DEFAULT_OWNER): void {
    this.files.set(filePath(directory, file, owner), bytes);
  }

  /** Returns the URL a user types to read the file `file` of `directory` of `owner`. */
  fileUrl(directory: string, file: string, owner = DEFAULT_OWNER): string {
    return `https://${this.address}${filePath(directory, file, owner)}`;
  }

  /**
   * Arms the published repository, or the directory of served files,
   * `directory` of `owner` to fail as `arm` until it is disarmed or the host
   * is reset, failing when nothing is published there or when it is armed
   * already.
   */
  async arm(directory: string, arm: GitHostArm, owner = DEFAULT_OWNER): Promise<void> {
    const key = repositoryKey(directory, owner);
    const published =
      this.servesFileUnder(key) ||
      (await stat(this.repositoryPath(directory, owner)).then(
        () => true,
        () => false,
      ));
    if (!published) {
      throw new Error(`the git host serves no repository ${key}.git to arm`);
    }

    if (this.arms.has(key)) {
      throw new Error(`the git host has armed the repository ${key}.git already`);
    }

    this.arms.set(key, arm);
  }

  /**
   * Disarms the repository `directory` of `owner`, so it serves again and
   * answers what a `hold` arm kept, and returns whether it was armed.
   */
  disarm(directory: string, owner = DEFAULT_OWNER): boolean {
    const wasArmed = this.arms.delete(repositoryKey(directory, owner));
    const isHeld = ({ served }: { readonly served: string }) =>
      armFor(this.arms, served)?.kind === "hold";
    const free = this.held.filter((request) => !isHeld(request));
    this.held = this.held.filter(isHeld);
    for (const { serve } of free) {
      serve();
    }

    return wasArmed;
  }

  /** Returns the current counts, which open a window for `requestsSince()`. */
  mark(): RequestWindow {
    return { requests: this.log.length, connections: this.connections };
  }

  /** Returns every request and the connection count since `window` opened. */
  requestsSince(window: RequestWindow): GitHostTraffic {
    return {
      requests: this.log.slice(window.requests).map((request) => copyRequest(request)),
      connections: this.connections - window.connections,
    };
  }

  /** Returns the path and the headers of every request since `window` opened. */
  requestHeadersSince(window: RequestWindow): readonly GitHostRequestHeaders[] {
    return this.log
      .slice(window.requests)
      .map((request) => ({ path: request.path, headers: { ...request.headers } }));
  }

  /** Resolves when a request arrives after `window`, without polling the host log. */
  waitForRequestAfter(window: RequestWindow, timeoutMs = 5_000): Promise<void> {
    // fallow-ignore-next-line code-duplication -- reviewed: the arrival and settle waiters share only their timer setup; each keeps its own wake condition and waiter set
    if (this.log.length > window.requests) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const waiter: { timer?: NodeJS.Timeout; finish: () => void } = {
        finish: () => undefined,
      };
      waiter.finish = (): void => {
        clearTimeout(waiter.timer);
        this.requestWaiters.delete(waiter.finish);
        resolve();
      };

      waiter.timer = setTimeout(() => {
        this.requestWaiters.delete(waiter.finish);
        reject(new Error(`the git host received no request after ${timeoutMs} ms`));
      }, timeoutMs);
      this.requestWaiters.add(waiter.finish);
    });
  }

  /** Resolves when every request after `window` has left its pending state. */
  waitForRequestsSettledAfter(window: RequestWindow, timeoutMs = 5_000): Promise<void> {
    const settled = (): boolean =>
      this.log.slice(window.requests).every((request) => request.status !== "pending");
    if (settled()) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const waiter: { timer?: NodeJS.Timeout; finish: () => void } = {
        finish: () => undefined,
      };
      waiter.finish = (): void => {
        if (!settled()) {
          return;
        }

        clearTimeout(waiter.timer);
        this.requestStatusWaiters.delete(waiter.finish);
        resolve();
      };

      waiter.timer = setTimeout(() => {
        this.requestStatusWaiters.delete(waiter.finish);
        reject(new Error(`the git host kept a request pending after ${timeoutMs} ms`));
      }, timeoutMs);
      this.requestStatusWaiters.add(waiter.finish);
    });
  }

  /** Returns the repositories, files, arms, requests, connections, and CGI children the host holds. */
  async snapshot(): Promise<GitHostSnapshot> {
    return {
      repositories: await listRepositories(this.repositoriesRoot),
      files: [...this.files.keys()].sort(),
      arms: [...this.arms.keys()],
      requests: this.log.map((request) => copyRequest(request)),
      connections: this.connections,
      children: this.children.size,
    };
  }

  /**
   * Empties the host: kills every CGI child and waits for it to close, then
   * clears the arms, the served files, and the log, removes every repository,
   * and closes idle connections, so no keep-alive socket reaches the next
   * scenario.
   */
  async reset(): Promise<void> {
    await this.killChildren();
    this.arms.clear();
    for (const request of this.held) {
      request.cancel();
    }

    this.held = [];
    this.files.clear();
    this.log.splice(0);
    this.connections = 0;
    const entries = await readdir(this.repositoriesRoot);
    await Promise.all(
      entries.map((entry) =>
        rm(path.join(this.repositoriesRoot, entry), { recursive: true, force: true }),
      ),
    );
    this.server.closeIdleConnections();
  }

  /** Closes every connection, kills every CGI child, and stops listening. */
  async close(): Promise<void> {
    this.server.closeAllConnections();
    await this.killChildren();
    await closeServer(this.server);
  }

  private servesFileUnder(key: string): boolean {
    const prefix = `/${key}/`;
    return [...this.files.keys()].some((served) => served.startsWith(prefix));
  }

  private async killChildren(): Promise<void> {
    await Promise.all(
      [...this.children].map(async (child) => {
        const closed = once(child, "close");
        child.kill("SIGKILL");
        await closed;
      }),
    );
  }

  private track(child: ChildProcess): void {
    this.children.add(child);
    child.on("close", () => {
      this.children.delete(child);
    });
  }

  private receive(req: IncomingMessage, res: ServerResponse): void {
    const logged: LoggedRequest = {
      method: req.method ?? "",
      path: req.url ?? "",
      headers: headersOf(req),
      status: "pending",
    };
    this.log.push(logged);
    for (const waiter of [...this.requestWaiters]) {
      waiter();
    }

    // A client that drops the socket must not crash the worker that hosts the server.
    req.on("error", () => {
      res.destroy();
    });
    res.on("error", () => {
      res.destroy();
    });
    res.on("close", () => {
      if (logged.status === "pending") {
        logged.status = "dropped";
      }

      for (const waiter of [...this.requestStatusWaiters]) {
        waiter();
      }
    });

    const served = servedPath(logged.path, `https://${this.address}`);
    if (served === undefined) {
      answerServerError(logged, res);
      return;
    }

    const arm = armFor(this.arms, served);
    if (arm?.kind === "hold") {
      const serve = () => {
        this.serve(logged, req, res, served);
      };

      this.held.push({ served, serve, cancel: () => res.destroy() });
      res.on("close", () => {
        this.held = this.held.filter((request) => request.serve !== serve);
      });
      return;
    }

    if (arm !== undefined && failArmed(arm, logged, req, res, served)) {
      return;
    }

    this.serve(logged, req, res, served, arm);
  }

  private serve(
    logged: LoggedRequest,
    req: IncomingMessage,
    res: ServerResponse,
    served: string,
    arm?: GitHostArm,
  ): void {
    const file = logged.method === "GET" ? this.files.get(served) : undefined;
    if (file !== undefined) {
      answerFile(logged, file, res);
      return;
    }

    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    req.on("end", () => {
      void this.answer(logged, req.headers, Buffer.concat(chunks), res, arm);
    });
  }

  private async answer(
    logged: LoggedRequest,
    headers: IncomingMessage["headers"],
    body: Buffer,
    res: ServerResponse,
    arm: GitHostArm | undefined,
  ): Promise<void> {
    // A CGI that printed its header block answers with its own status and
    // body, also when it then exits non-zero, as upload-pack does after it
    // refuses a want (SG-HRN-02). The request answers 500, and the log says so,
    // when the CGI fails before its header block ends or is killed, or when
    // it prints a status or a header Node cannot send. Nothing escapes, so no
    // request can crash the worker that hosts the server.
    try {
      const request = {
        method: logged.method,
        url: new URL(logged.path, `https://${this.address}`),
        headers,
        body,
      };
      const policy = shaWantPolicy(arm);
      const env = cgiEnvironment(request, this.repositoriesRoot, this.gitHome, policy);
      const args = httpBackendArguments(policy);
      const response = parseCgiResponse(
        await runHttpBackend(args, env, body, (child) => {
          this.track(child);
        }),
      );
      logged.status = response.status;
      writeResponse(res, response);
    } catch {
      answerServerError(logged, res);
    }
  }
}
