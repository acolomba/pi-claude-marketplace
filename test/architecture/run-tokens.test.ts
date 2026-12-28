/**
 * @fileoverview Pins the run-token projections of a cause chain entry: the
 * `{uuid}` and `{clone key}` tokens that stand for a clone's random staging
 * folder and a plugin mirror's key, the recorded error tokens of a dropped
 * connection and of a refused `mcp-adapter.json` write, the `{git output}`
 * token that stands for git's own output, and the `{newer schema version}`
 * token of a `found` field and of the generation a warning or refusal text
 * names.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { CLAUDE_CODE_VERSION } from "../../extensions/pi-claude-marketplace/domain/claude-code-version.ts";
import { STATE_SCHEMA_VERSION } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  MCP_ADAPTER_WRITE_ERROR_TOKEN,
  projectGitOutputLines,
  projectTokens,
} from "../../features/lib/run-tokens.ts";

import type { RunTokens } from "../../features/lib/run-tokens.ts";

function runTokens(overrides: Partial<RunTokens> = {}): RunTokens {
  return {
    home: "/sandbox/home",
    projectDir: "/sandbox/project",
    agentDir: "/sandbox/agent",
    gitHost: "127.0.0.1:4443",
    scenarioStartedAt: 0,
    revisions: new Map(),
    commits: new Map(),
    errors: new Map(),
    ...overrides,
  };
}

test("GEN-02: projects a found generation one past this build's as the newer schema version", () => {
  // arrange
  const newer = String(STATE_SCHEMA_VERSION + 1);

  // act
  const projected = projectTokens("found", newer, runTokens());

  // assert
  assert.strictEqual(projected, "{newer schema version}");
});

test("GEN-02: keeps any other found generation, and the newer one under another key", () => {
  // arrange
  const newer = String(STATE_SCHEMA_VERSION + 1);

  // act
  const projected = [
    projectTokens("found", String(STATE_SCHEMA_VERSION), runTokens()),
    projectTokens("found", "999", runTokens()),
    projectTokens("tallyFailures", newer, runTokens()),
  ];

  // assert
  assert.deepStrictEqual(projected, [String(STATE_SCHEMA_VERSION), "999", newer]);
});

test("GEN-02: projects the newer generation a text names, and no other number", () => {
  // arrange
  const newer = STATE_SCHEMA_VERSION + 1;
  const text =
    `user scope skipped: this release does not read its state.json (schema version ${newer}). ` +
    `Not schema version ${newer}0, schema version ${STATE_SCHEMA_VERSION}, or ${newer} alone.`;

  // act
  const projected = projectTokens("", text, runTokens());

  // assert
  assert.strictEqual(
    projected,
    "user scope skipped: this release does not read its state.json (schema version {newer schema version}). " +
      `Not schema version ${newer}0, schema version ${STATE_SCHEMA_VERSION}, or ${newer} alone.`,
  );
});

test("projects a lowercase UUID in a cause chain entry, one that starts with a digit included", () => {
  // arrange
  const entry = "staging folder '0b5a2f4c-9d3e-4a1b-8c7d-6e5f4a3b2c1d' kept";

  // act
  const projected = projectTokens("causeChain", entry, runTokens());

  // assert
  assert.strictEqual(projected, "staging folder '{uuid}' kept");
});

test("keeps a UUID under a key other than the cause chain", () => {
  // arrange
  const value = "0b5a2f4c-9d3e-4a1b-8c7d-6e5f4a3b2c1d";

  // act
  const projected = projectTokens("name", value, runTokens());

  // assert
  assert.strictEqual(projected, value);
});

test("projects the key of a mirror folder of 12 hex digits and no other length", () => {
  // arrange
  const entry = "mirror-0123456789ab mirror-0123456789a mirror-0123456789abc";

  // act
  const projected = projectTokens("causeChain", entry, runTokens());

  // assert
  assert.strictEqual(projected, "mirror-{clone key} mirror-0123456789a mirror-0123456789abc");
});

test("keeps a mirror folder under a key other than the cause chain", () => {
  // arrange
  const value = "Cloning into 'mirror-0123456789ab'...";

  // act
  const projected = projectTokens("text", value, runTokens());

  // assert
  assert.strictEqual(projected, value);
});

test("projects a revision before the mirror key, so a key that holds its digits reads as the revision", () => {
  // arrange
  const tokens = runTokens({ revisions: new Map([["{ghp revision 1}", "0123456789ab"]]) });
  const entry = "version 0123456789ab in mirror-0123456789ab, then mirror-fedcba987654";

  // act
  const projected = projectTokens("causeChain", entry, tokens);

  // assert
  assert.strictEqual(
    projected,
    "version {ghp revision 1} in mirror-{ghp revision 1}, then mirror-{clone key}",
  );
});

test("projects the recorded words of a dropped connection in any key", () => {
  // arrange
  const tokens = runTokens({
    errors: new Map([["{dropped connection error}", "Recv failure: Connection reset by peer"]]),
  });
  const entry =
    "fatal: unable to access 'https://127.0.0.1:4443/acme/tools.git/': Recv failure: Connection reset by peer";

  // act
  const projected = projectTokens("causeChain", entry, tokens);

  // assert
  assert.strictEqual(
    projected,
    "fatal: unable to access 'https://{git host}/acme/tools.git/': {dropped connection error}",
  );
});

test("D-PG10-25: projects a refused mcp-adapter.json write cut to its file with any temporary number", () => {
  // arrange
  const tokens = runTokens({
    errors: new Map([
      [
        MCP_ADAPTER_WRITE_ERROR_TOKEN,
        "EACCES: permission denied, open '/sandbox/project/.pi/mcp-adapter.json.1'",
      ],
    ]),
  });

  // act
  const projected = projectTokens(
    "causeChain",
    "EACCES: permission denied, open 'mcp-adapter.json.3570111672'",
    tokens,
  );

  // assert
  assert.strictEqual(projected, MCP_ADAPTER_WRITE_ERROR_TOKEN);
});

test("reads git's output in a cause chain entry as the git output token", () => {
  // arrange
  const entry = "git printed: Cloning into 'x'...; fatal: unable to get password from user";

  // act
  const projected = projectTokens("causeChain", entry, runTokens());

  // assert
  assert.strictEqual(projected, "git printed: {git output}");
});

test("keeps git's output that still holds an absolute path, so a missed redaction shows", () => {
  // arrange
  const entry = "git printed: fatal: could not create work tree dir '/home/u/x': Permission denied";

  // act
  const projected = projectTokens("causeChain", entry, runTokens());

  // assert
  assert.strictEqual(projected, entry);
});

test("keeps git's output under a key other than the cause chain", () => {
  // arrange
  const value = "git printed: fatal: unable to get password from user";

  // act
  const projected = projectTokens("text", value, runTokens());

  // assert
  assert.strictEqual(projected, value);
});

test("reads git's output at the end of a notice line as the git output token", () => {
  // arrange
  const text = "  cause: Failed. -> git printed: fatal: terminal prompts disabled\nnext line";

  // act
  const projected = projectGitOutputLines(text);

  // assert
  assert.strictEqual(projected, "  cause: Failed. -> git printed: {git output}\nnext line");
});

test("projects only the exact Claude Code release in a result", () => {
  // arrange
  const release = "Claude Code " + CLAUDE_CODE_VERSION;
  const others = [
    release + "0",
    release + ".1",
    release + "-rc",
    release + "+build",
    "Claude Code 0.0.0",
  ].join(", ");

  // act
  const projected = projectTokens("causeChain", release + ". " + others, runTokens());

  // assert
  assert.equal(projected, "Claude Code {claude code release}. " + others);
});
