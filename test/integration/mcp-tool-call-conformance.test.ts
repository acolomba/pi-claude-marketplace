// test/integration/mcp-tool-call-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) of the call that an MCP tool hook makes
// (D-RG14-01, D-RG14-05). It runs the client against the cached
// pi-mcp-adapter in a real Pi. No scenario shows the codes and the result
// shapes that the adapter answers with, or that a call fails at the session
// start when the adapter loads last and works at the load that follows.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { resolveCompanion } from "../../features/lib/companions.ts";
import { HOOK_MCP_TOOL_SERVER, writeStubAnswers } from "../../features/lib/hook-mcp-tool-server.ts";
import {
  adapterCredentialStoreEnvironment,
  writeAdapterOnboardingSeed,
} from "../../features/lib/mcp-implementation.ts";
import { PiProcess } from "../../features/lib/pi-process.ts";
import { within } from "../../features/lib/subagent-hook-session.ts";
import { harnessDirectory } from "../../features/lib/turn-records.ts";

import { MCP_TOOL_CALL_PROBE } from "./mcp-tool-call-probe.ts";

import type { ProbeCall, ProbeRow, ProbeText } from "./mcp-tool-call-probe.ts";
import type { TestContext } from "node:test";

// The first answer waits for Pi's start, which compiles both extensions, and
// for the adapter's own wait on its servers.
const ANSWER_TIMEOUT_MS = 180_000;

const LETTERS = "x".repeat(80);

const STRUCTURED_CONTENT = "structuredContent:\n";

const DENIAL = '{"decision":"block","reason":"policy denied"}';

// Results over the adapter's limit for the raw result, whose parts show only
// in its list of them.
const LARGE_RESULTS = [
  {
    content: [
      { type: "text", text: DENIAL },
      { type: "resource", resource: { uri: "scan://report", text: "r".repeat(20_000) } },
      { type: "resource_link", uri: "scan://report", name: "report" },
      { type: "image", data: "aGk=", mimeType: "image/png" },
      { type: "audio", data: "aGk=", mimeType: "audio/wav" },
      { type: "text", text: "é".repeat(10) },
    ],
    structuredContent: { decision: "approve" },
  },
  { content: [], structuredContent: { reason: "x".repeat(17_000) } },
  { content: Array.from({ length: 21 }, () => ({ type: "text", text: "x".repeat(1_000) })) },
];

const PROBE_EXTENSION = fileURLToPath(new URL("mcp-tool-call-probe.ts", import.meta.url));

// Starts a Pi that loads the probe before the adapter, with three servers of
// the user, and registers its stop and the sandbox's removal with `t`.
async function startProbePi(t: TestContext): Promise<PiProcess> {
  const adapter = await resolveCompanion("pi-mcp-adapter");
  // The onboarding seed goes only into a root with this prefix.
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "pi-cm-features-mcp-call-")));
  let pi: PiProcess | undefined = undefined;
  t.after(async () => {
    try {
      await pi?.stop();
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
  const home = path.join(root, "home");
  const agentDir = path.join(home, ".pi", "agent");
  const cwd = path.join(root, "project");
  const temporaryDirectory = path.join(home, "tmp");
  const harness = harnessDirectory(home);
  await mkdir(agentDir, { recursive: true });
  await mkdir(cwd);
  await mkdir(temporaryDirectory);
  await mkdir(harness);
  await writeStubAnswers(harness, "user", "scripted", [
    { characters: 16_000 },
    { characters: 17_000 },
    { characters: 60_000 },
    ...LARGE_RESULTS.map((result) => ({ result })),
  ]);
  await writeFile(
    path.join(agentDir, "mcp-adapter.json"),
    JSON.stringify({
      mcpServers: {
        scripted: {
          command: process.execPath,
          args: [HOOK_MCP_TOOL_SERVER, "echo", "user", "scripted"],
        },
        plain: { command: process.execPath, args: [HOOK_MCP_TOOL_SERVER, "echo"] },
        exits: { command: process.execPath, args: ["--eval", ""] },
      },
    }),
  );
  await writeAdapterOnboardingSeed(agentDir, adapter.version);
  const certificates = path.join(root, "no-extra-certificates.pem");
  await writeFile(certificates, "");
  pi = await PiProcess.start(
    { home, agentDir, cwd },
    {
      NODE_EXTRA_CA_CERTS: certificates,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: path.join(home, ".gitconfig"),
      GIT_SSL_CAINFO: certificates,
      PATH: process.env.PATH ?? "",
    },
    {
      realExtension: PROBE_EXTENSION,
      extensions: [adapter.entry],
      environment: { TMPDIR: temporaryDirectory, ...adapterCredentialStoreEnvironment() },
    },
  );
  return pi;
}

// Leaves out what the adapter may word as it likes: the notice that stands in
// for an answer over its limit, the text that stands in for a part that is no
// text, and the JSON text of the structured content.
function withoutAdapterWording(row: ProbeRow): unknown {
  if (row.kind !== "result") {
    return row;
  }

  const describe = (text: ProbeText): unknown => {
    if (row.outputGuard) {
      return text.length < 1_000 && !text.start.includes("xx") ? "a short notice" : text;
    }

    if (text.start.startsWith("[")) {
      return "another part";
    }

    return text.start.startsWith(STRUCTURED_CONTENT) ? STRUCTURED_CONTENT : text;
  };

  return { ...row, content: row.content.map((text) => describe(text)) };
}

test("D-RG14-01: the installed pi-mcp-adapter answers each call as the client reads it", async (t) => {
  // arrange
  const calls: readonly ProbeCall[] = [
    { name: "a server that exits", server: "exits", tool: "echo", text: "" },
    { name: "an error result", server: "plain", tool: "echo", text: "fail" },
    { name: "an unknown server", server: "absent", tool: "echo", text: "" },
    { name: "an unknown tool", server: "plain", tool: "absent", text: "" },
    { name: "16,000 characters", server: "scripted", tool: "echo", text: "" },
    { name: "17,000 characters", server: "scripted", tool: "echo", text: "" },
    { name: "60,000 characters", server: "scripted", tool: "echo", text: "" },
    { name: "parts beside a large resource", server: "scripted", tool: "echo", text: "" },
    { name: "a large structure alone", server: "scripted", tool: "echo", text: "" },
    { name: "21 parts", server: "scripted", tool: "echo", text: "" },
    { name: "an image", server: "plain", tool: "echo", text: "image" },
  ];
  const pi = await startProbePi(t);

  // act
  const { entries, extensionErrors } = await within(
    pi.request({ type: "prompt", message: `/${MCP_TOOL_CALL_PROBE} ${JSON.stringify(calls)}` }),
    ANSWER_TIMEOUT_MS,
    "the probe's command",
  );

  // assert
  assert.deepStrictEqual(extensionErrors, []);
  assert.deepStrictEqual(
    entries.map(({ customType }) => customType),
    [MCP_TOOL_CALL_PROBE],
  );
  assert.deepStrictEqual((entries[0]?.data as readonly ProbeRow[]).map(withoutAdapterWording), [
    { name: "session_start", kind: "failed", cause: "not-connected", code: "no_session" },
    {
      name: "resources_discover",
      kind: "result",
      raw: { types: ["text"], texts: [{ length: 9, start: "echo:load" }] },
      summary: null,
      read: { length: 9, start: "echo:load" },
      content: [{ length: 9, start: "echo:load" }],
      outputGuard: false,
    },
    { name: "a server that exits", kind: "failed", cause: "not-connected", code: "server_backoff" },
    { name: "an error result", kind: "failed", cause: "tool-error", code: "tool_error" },
    { name: "an unknown server", kind: "failed", cause: "not-connected", code: "server_not_found" },
    { name: "an unknown tool", kind: "failed", cause: "call-failed", code: "tool_not_found" },
    {
      name: "16,000 characters",
      kind: "result",
      raw: { types: ["text"], texts: [{ length: 16_000, start: LETTERS }] },
      summary: null,
      read: { length: 16_000, start: LETTERS },
      content: [{ length: 16_000, start: LETTERS }],
      outputGuard: false,
    },
    {
      name: "17,000 characters",
      kind: "result",
      raw: null,
      summary: [{ type: "text", bytes: 17_000 }],
      read: { length: 17_000, start: LETTERS },
      content: [{ length: 17_000, start: LETTERS }],
      outputGuard: false,
    },
    {
      name: "60,000 characters",
      kind: "result",
      raw: null,
      summary: [{ type: "text", bytes: 60_000 }],
      read: null,
      content: ["a short notice"],
      outputGuard: true,
    },
    {
      name: "parts beside a large resource",
      kind: "result",
      raw: null,
      summary: [
        { type: "text", bytes: 45 },
        { type: "resource" },
        { type: "resource_link" },
        { type: "image" },
        { type: "audio" },
        { type: "text", bytes: 20 },
      ],
      read: { length: 64, start: `${DENIAL}\n[image]\n${"é".repeat(10)}` },
      content: [
        { length: 45, start: DENIAL },
        "another part",
        "another part",
        "another part",
        { length: 10, start: "é".repeat(10) },
        STRUCTURED_CONTENT,
      ],
      outputGuard: false,
    },
    {
      name: "a large structure alone",
      kind: "result",
      raw: null,
      summary: [],
      read: { length: 0, start: "" },
      content: [{ length: 17_018, start: `{\n  "reason": "${"x".repeat(65)}` }],
      outputGuard: false,
    },
    {
      name: "21 parts",
      kind: "result",
      raw: null,
      summary: [
        ...Array.from({ length: 20 }, () => ({ type: "text", bytes: 1_000 })),
        { type: "omitted" },
      ],
      read: null,
      content: Array.from({ length: 21 }, () => ({ length: 1_000, start: LETTERS })),
      outputGuard: false,
    },
    {
      name: "an image",
      kind: "result",
      raw: {
        types: ["text", "image"],
        texts: [{ length: 19, start: "ORIGINAL_IMAGE_TEXT" }],
      },
      summary: null,
      read: { length: 27, start: "ORIGINAL_IMAGE_TEXT\n[image]" },
      content: [{ length: 19, start: "ORIGINAL_IMAGE_TEXT" }, STRUCTURED_CONTENT],
      outputGuard: false,
    },
  ]);
});
