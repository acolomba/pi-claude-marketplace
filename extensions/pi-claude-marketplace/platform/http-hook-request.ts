import { promises as dns } from "node:dns";
import * as http from "node:http";
import * as https from "node:https";

import type { LookupAddress, LookupAllOptions } from "node:dns";
import type { LookupFunction } from "node:net";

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
  const request = transport.request(url, {
    method: "POST",
    agent,
    signal,
    lookup: guardedLookup(input),
    headers,
  });
  return new Promise<HttpHookReply>((resolve, reject) => {
    request.on("error", reject);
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
        },
      });
      response.once("end", () => {
        resolve({ status, body: reader.text() });
      });
    });
    request.end(body);
  });
}

/** Sends one POST and closes its agent after the first answer or error. */
export async function requestHttpHook(input: HttpHookRequest): Promise<HttpHookReply> {
  const { url, signal } = input;
  signal.throwIfAborted();
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Unsupported HTTP hook protocol");
  }

  const { loopback, refusal } = input.destination(url);
  if (refusal !== undefined) {
    throw new Error(refusal);
  }

  const Agent = url.protocol === "https:" ? https.Agent : http.Agent;
  const agent = new Agent({ keepAlive: false, proxyEnv: loopback ? {} : input.proxyEnv });
  try {
    return await send(input, agent);
  } finally {
    agent.destroy();
  }
}
