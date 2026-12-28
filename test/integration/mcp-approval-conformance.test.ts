// test/integration/mcp-approval-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) of the request that pi-mcp-adapter sends just
// before a server gets a call (D-PO5-04). It runs the reader of the request
// against the cached pi-mcp-adapter in a real Pi. Each scenario of a refused
// call goes through more of the extension, and none shows that the adapter
// gives an own call the origin by which the reader leaves it out.

import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { HOOK_MCP_TOOL_SERVER } from "../../features/lib/hook-mcp-tool-server.ts";
import { within } from "../../features/lib/subagent-hook-session.ts";

import { MCP_APPROVAL_PROBE, PROBED_CALL } from "./mcp-approval-probe.ts";
import { createProbeSandbox } from "./probe-pi.ts";

import type { ApprovalProbeReport } from "./mcp-approval-probe.ts";

// The answer waits for Pi's start, which compiles both extensions, and for the
// adapter's own wait on its servers.
const ANSWER_TIMEOUT_MS = 180_000;

test("D-PO5-04: the installed pi-mcp-adapter asks about a call of another extension in the shape that is read, and not about an own call", async (t) => {
  // arrange
  const sandbox = await createProbeSandbox(t);
  const pi = await sandbox.start({
    probe: fileURLToPath(new URL("mcp-approval-probe.ts", import.meta.url)),
    first: "probe",
    userServers: {
      [PROBED_CALL.server]: {
        command: process.execPath,
        args: [HOOK_MCP_TOOL_SERVER, PROBED_CALL.tool],
      },
    },
  });

  // act
  const { entries, extensionErrors } = await within(
    pi.request({ type: "prompt", message: `/${MCP_APPROVAL_PROBE}` }),
    ANSWER_TIMEOUT_MS,
    "the probe's command",
  );

  // assert
  assert.deepStrictEqual(extensionErrors, []);
  const report: ApprovalProbeReport = {
    checked: [{ ...PROBED_CALL, shownName: "plain_echo", origin: "script", isToolCall: false }],
    haveIds: [true],
    own: "result",
    otherOk: false,
  };
  assert.deepStrictEqual(
    entries.map(({ customType, data }) => [customType, data]),
    [[MCP_APPROVAL_PROBE, report]],
  );
});
