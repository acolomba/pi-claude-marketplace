/**
 * @fileoverview A profile Pi's isolated network for private HTTP hook addresses.
 * This extension loads before the real extension captures the DNS resolver.
 * The only socket it can open goes to the scenario server on loopback.
 */

import assert from "node:assert/strict";
import { promises as dns } from "node:dns";
import { appendFileSync } from "node:fs";
import { Agent, type ClientRequestArgs } from "node:http";
import { createConnection } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { harnessDirectory } from "./turn-records.ts";

import type { LookupAllOptions } from "node:dns";

/** Loaded only in the scenario's Pi process. */
export const HTTP_HOOK_NETWORK_EXTENSION = fileURLToPath(import.meta.url);
/** Each resolver call and loopback connection goes to this log. */
export const HTTP_HOOK_NETWORK_LOG = "http-hook-network.jsonl";

const PRIVATE_IP = "10.0.0.5";
const PRIVATE_NAME = "private.test";

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function httpHookNetwork(): void {
  const port = Number(process.env.HTTP_HOOK_FIXTURE_PORT);
  assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
  const log = path.join(harnessDirectory(process.env.HOME ?? ""), HTTP_HOOK_NETWORK_LOG);
  function record(event: string): void {
    appendFileSync(log, `${JSON.stringify(event)}\n`);
  }

  Object.assign(dns, {
    lookup(name: string, options: LookupAllOptions) {
      assert.strictEqual(name, PRIVATE_NAME);
      assert.strictEqual(options.all, true);
      record(`resolve ${name} to ${PRIVATE_IP}`);
      return Promise.resolve([{ address: PRIVATE_IP, family: 4 }]);
    },
  });

  // Keep the real request, headers and lookup guard. A name never gets a
  // socket, even if a regression lets the synthetic address through.
  Object.assign(Agent.prototype, {
    createConnection(options: ClientRequestArgs, fail: (error: Error) => void) {
      if (options.host === PRIVATE_IP) {
        record(`redirect ${PRIVATE_IP} to loopback`);
        return createConnection({ host: "127.0.0.1", port });
      }

      assert.strictEqual(options.host, PRIVATE_NAME);
      assert.ok(options.lookup);
      options.lookup(PRIVATE_NAME, { all: true }, (error) => {
        fail(error ?? new Error("the fixture refuses every resolved address"));
      });
      return undefined;
    },
  });
  record(`ready ${process.pid} ${port}`);
}
