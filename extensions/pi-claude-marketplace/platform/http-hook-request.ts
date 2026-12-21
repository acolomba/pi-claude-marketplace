import { promises as dns } from "node:dns";
import * as http from "node:http";
import * as https from "node:https";
import { addAbortSignal } from "node:stream";
import { urlToHttpOptions } from "node:url";

import type { LookupAddress, LookupAllOptions } from "node:dns";
import type { LookupFunction, Socket } from "node:net";

/** One hook POST, including the policy and stream reader for this dispatch. */
export interface HttpHookRequest {
  readonly url: URL;
  readonly body: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly signal: AbortSignal;
  readonly proxyEnv: NodeJS.ProcessEnv;
  readonly destination: (url: URL) => { loopback: boolean; refusal?: string };
  readonly resolve: (name: string, options: LookupAllOptions) => Promise<LookupAddress[]>;
  readonly refusal: (name: string, address: string) => string | undefined;
  readonly collect: (
    stream: NodeJS.ReadableStream,
    onError: (error: Error) => void,
    bound: { limit: number; onLimit: () => void },
  ) => { text: () => string };
  readonly limit: number;
}

/** Looks up every address of the requested name with the system resolver. */
export const resolveHttpHost: HttpHookRequest["resolve"] = dns.lookup;

/** The first status and the bounded text of a successful response. */
export interface HttpHookReply {
  readonly status: number;
  readonly body: string;
}

async function checkedAnswers(
  input: HttpHookRequest,
  name: string,
  options: LookupAllOptions,
): Promise<{ first: LookupAddress; answers: LookupAddress[] }> {
  const answers = await input.resolve(name, options);
  const [first] = answers;
  if (first === undefined) {
    throw new Error(`getaddrinfo ENOTFOUND ${name}`);
  }

  for (const { address } of answers) {
    const refusal = input.refusal(name, address);
    if (refusal !== undefined) {
      throw new Error(refusal);
    }
  }

  return { first, answers };
}

// Return the checked answers to the socket itself. A second lookup could
// otherwise replace an allowed address before the connection starts.
function guardedLookup(input: HttpHookRequest): LookupFunction {
  return (name, options, callback) => {
    void checkedAnswers(input, name, { ...options, all: true }).then(
      ({ first, answers }) => {
        if (options.all) {
          callback(null, answers);
        } else {
          callback(null, first.address, first.family);
        }
      },
      (error: unknown) => {
        // Both the system resolver and the policy reject with an Error.
        callback(error as Error, "");
      },
    );
  };
}

function send(input: HttpHookRequest, agent: http.Agent): Promise<HttpHookReply> {
  const { url, body, signal } = input;
  const transport = url.protocol === "https:" ? https : http;
  const headers = {
    accept: "application/json, text/plain, */*",
    "content-type": "application/json",
    ...input.headers,
    "content-length": Buffer.byteLength(body),
  };
  const options: https.RequestOptions = {
    method: "POST",
    agent,
    signal,
    lookup: guardedLookup(input),
    rejectUnauthorized: true,
    // An explicit Host header must not change the TLS identity. Node uses
    // an empty server name to suppress SNI for IP literals.
    servername: /^(?:\[|\d+\.\d+\.\d+\.\d+$)/.test(url.hostname) ? "" : url.hostname,
    headers,
  };
  const request = transport.request(url, options);
  return new Promise<HttpHookReply>((resolve, reject) => {
    request.on("error", (error: NodeJS.ErrnoException) => {
      // Node includes the proxy URL and the proxy's status text in this error.
      reject(
        error.code === "ERR_PROXY_TUNNEL" ? new Error("HTTP hook proxy tunnel failed") : error,
      );
    });
    // Node hands an upgraded socket to the client outside the agent pool.
    request.once("upgrade", (response, socket) => {
      socket.destroy();
      resolve({ status: Number(response.statusCode), body: "" });
    });
    request.once("response", (response) => {
      // The client response event always has a parsed status line.
      const status = Number(response.statusCode);
      if (status < 200 || status >= 300) {
        response.destroy();
        resolve({ status, body: "" });
        return;
      }

      const reader = input.collect(response, reject, {
        limit: input.limit,
        onLimit: () => {
          reject(new Error("HTTP hook response exceeded the text limit"));
          response.destroy();
        },
      });
      response.once("end", () => {
        resolve({ status, body: reader.text() });
      });
    });
    request.end(body);
  });
}

// IP literals skip lookup. Ask Node to apply its NO_PROXY rules to the same
// host and port without opening a socket. Only a proxy gets an absolute path.
function usesProxy(url: URL, proxy: string, exclusions: string | undefined): boolean {
  const agent = new http.Agent({ proxyEnv: { HTTP_PROXY: proxy, NO_PROXY: exclusions } });
  agent.createConnection = () => undefined;
  const { hostname, port } = urlToHttpOptions(url);
  try {
    const route = http.request({
      agent,
      hostname,
      // Node also treats port zero as the protocol default.
      port: Number(port) || (url.protocol === "https:" ? 443 : 80),
    });
    route.destroy();
    return route.path.startsWith("http://");
  } finally {
    agent.destroy();
  }
}

function proxySetting(env: NodeJS.ProcessEnv, name: string): string | undefined {
  // Node ignores empty lowercase settings.
  return [env[name.toLowerCase()], env[name]].find(Boolean);
}

function hookAgent(input: HttpHookRequest): http.Agent {
  const { url, proxyEnv: env } = input;
  const { loopback, refusal } = input.destination(url);
  const secure = url.protocol === "https:";
  const Agent = secure ? https.Agent : http.Agent;
  const proxy = proxySetting(env, secure ? "HTTPS_PROXY" : "HTTP_PROXY");
  if (loopback || !proxy) {
    if (refusal !== undefined) {
      throw new Error(refusal);
    }

    return new Agent({ keepAlive: false, proxyEnv: {} });
  }

  const exclusions = proxySetting(env, "NO_PROXY");
  try {
    // Node silently goes direct for unsupported proxy schemes.
    if (!/^https?:\/\//.test(proxy)) {
      throw new Error("Unsupported proxy");
    }

    if (refusal === undefined || usesProxy(url, proxy, exclusions)) {
      const agent = new Agent({
        keepAlive: false,
        proxyEnv: { HTTP_PROXY: proxy, HTTPS_PROXY: proxy, NO_PROXY: exclusions },
      });
      if (agent instanceof https.Agent) {
        // CONNECT runs before the request or agent pool owns the socket.
        // The native HTTPS agent always returns that socket synchronously.
        agent.createConnection = (options, callback) =>
          addAbortSignal(
            input.signal,
            https.Agent.prototype.createConnection.call(agent, options, callback) as Socket,
          );
      }

      return agent;
    }
  } catch {
    throw new Error("Invalid HTTP hook proxy configuration");
  }

  throw new Error(refusal);
}

/** Sends one POST and closes its agent after the first answer or error. */
export async function requestHttpHook(input: HttpHookRequest): Promise<HttpHookReply> {
  const { url, signal } = input;
  signal.throwIfAborted();
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Unsupported HTTP hook protocol");
  }

  const agent = hookAgent(input);
  try {
    return await send(input, agent);
  } finally {
    agent.destroy();
  }
}
