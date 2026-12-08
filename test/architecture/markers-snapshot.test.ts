import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import {
  GENERATED_AGENT_MARKER,
  isOwnedAgentFile,
} from "../../extensions/pi-claude-marketplace/bridges/agents/marker.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";

// AG-5 marker bytes are a persisted contract. Independently authored documents
// prove the current format remains readable; malformed near-matches remain foreign.
test("AG-5 preserves the current generated marker bytes", () => {
  // arrange
  const expectedMarker = "generatedBy: pi-claude-marketplace";

  // act
  const marker = GENERATED_AGENT_MARKER;

  // assert
  assert.strictEqual(marker, expectedMarker);
});

test("AG-5 recognizes existing current provenance bytes without changing them", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(tmpdir(), "agent-marker-contract-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const target = path.join(root, "pi-claude-marketplace-tools-reviewer.md");
  const document =
    "---\nname: pi-claude-marketplace-tools-reviewer\nprovenance:\n  generatedBy: pi-claude-marketplace\n---\n\nReview.\n";
  await writeFile(target, document);

  // act
  const ownership = await isOwnedAgentFile(target);

  // assert
  assert.deepStrictEqual(ownership, { ok: true });
  assert.strictEqual(await readFile(target, "utf8"), document);
});

test("AG-5 refuses a near-match basename despite a valid current marker", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(tmpdir(), "agent-marker-contract-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const target = path.join(root, "pi-claude-marketplac-tools-reviewer.md");
  const document =
    "---\nname: pi-claude-marketplac-tools-reviewer\nprovenance:\n  generatedBy: pi-claude-marketplace\n---\n\nReview.\n";
  await writeFile(target, document);

  // act
  const ownership = await isOwnedAgentFile(target);

  // assert
  assert.deepStrictEqual(ownership, {
    ok: false,
    reason:
      'target filename "pi-claude-marketplac-tools-reviewer.md" does not start with "pi-claude-marketplace-"',
  });
  assert.strictEqual(await readFile(target, "utf8"), document);
});

test("AG-5 refuses a near-match current marker on a correctly named file", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(tmpdir(), "agent-marker-contract-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const target = path.join(root, "pi-claude-marketplace-tools-reviewer.md");
  const document = "generatedBy: pi-claude-marketplac\n";
  await writeFile(target, document);

  // act
  const ownership = await isOwnedAgentFile(target);

  // assert
  assert.deepStrictEqual(ownership, {
    ok: false,
    reason: `target ${target} is missing the generated marker`,
  });
  assert.strictEqual(await readFile(target, "utf8"), document);
});

test("D-09 state lock file is the .state-lock sentinel below extensionRoot", () => {
  // arrange
  const locations = locationsFor("project", "/tmp/pi-project");

  // act
  const stateLockFile = locations.stateLockFile;

  // assert
  assert.strictEqual(stateLockFile, path.join(locations.extensionRoot, ".state-lock"));
});
