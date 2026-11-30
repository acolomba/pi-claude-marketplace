/**
 * @fileoverview Pins the run-token projections of a cause chain entry: the
 * `{uuid}` and `{clone key}` tokens that stand for a clone's random staging
 * folder and a plugin mirror's key, the recorded error token of a dropped
 * connection, and the `{cut git output}` token that stands for the head of a
 * git output the extension cut.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { projectTokens } from "../../features/lib/run-tokens.ts";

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

test("projects a lowercase UUID in a cause chain entry, one that starts with a digit included", () => {
  // arrange
  const entry = "git printed: Cloning into '0b5a2f4c-9d3e-4a1b-8c7d-6e5f4a3b2c1d'...; fatal: no";

  // act
  const projected = projectTokens("causeChain", entry, runTokens());

  // assert
  assert.strictEqual(projected, "git printed: Cloning into '{uuid}'...; fatal: no");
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

// The lines of a submodule clone that git refused, joined as a cause chain
// entry joins them, with the git host at `host`.
function refusedCloneLines(host: string): string {
  return [
    "Submodule 'a' registered",
    "Cloning into 'a'...",
    "fatal: transport 'file' not allowed",
    `fatal: clone of 'https://${host}/acme/a.git' failed`,
    "Failed to clone 'a', aborting",
  ].join("; ");
}

// Filler that makes the refused clone lines `length` characters long.
function fillerTo(length: number): string {
  return "x".repeat(length - refusedCloneLines("127.0.0.1:4443").length);
}

test("reads the head of a git output cut to 500 characters as the cut and keeps its last three parts", () => {
  // arrange
  const entry = `git printed: ${fillerTo(500)}${refusedCloneLines("127.0.0.1:4443")}`;

  // act
  const projected = projectTokens("causeChain", entry, runTokens());

  // assert
  assert.strictEqual(
    projected,
    "git printed: {cut git output}; fatal: transport 'file' not allowed; " +
      "fatal: clone of 'https://{git host}/acme/a.git' failed; Failed to clone 'a', aborting",
  );
});

test("keeps a git output shorter than the cut as it is", () => {
  // arrange
  const entry = `git printed: ${fillerTo(499)}${refusedCloneLines("127.0.0.1:4443")}`;

  // act
  const projected = projectTokens("causeChain", entry, runTokens());

  // assert
  assert.strictEqual(projected, `git printed: ${fillerTo(499)}${refusedCloneLines("{git host}")}`);
});

test("keeps a cut git output under a key other than the cause chain", () => {
  // arrange
  const value = `git printed: ${fillerTo(500)}${refusedCloneLines("127.0.0.1:4443")}`;

  // act
  const projected = projectTokens("text", value, runTokens());

  // assert
  assert.strictEqual(projected, `git printed: ${fillerTo(500)}${refusedCloneLines("{git host}")}`);
});
