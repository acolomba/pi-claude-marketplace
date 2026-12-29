import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { EXTENSION_ROOT_REL, STATE_WRITE_SEAM_TARGETS } from "./gate-targets.ts";
import { REPO_ROOT } from "./source-scan.ts";

const EXTENSION_ROOT = path.join(REPO_ROOT, EXTENSION_ROOT_REL);

/**
 * SPLIT-02 -- write-seam ownership for the user config file
 * (`claude-plugins.json` / `claude-plugins.local.json`), the internal
 * state file (`state.json`), and the secrets file
 * (`claude-plugins.secrets.json`).
 *
 * The persistence layer exposes these write seams:
 *   - `persistence/config-io.ts::saveConfig` is the SOLE writer of either
 *     config file. `saveConfig` runs `assertPathInside(scopeRoot, filePath,
 *     ...)` BEFORE `atomicWriteJson` (NFR-10 write-site).
 *   - `persistence/state-io.ts::saveState` is the SOLE writer of
 *     `state.json`.
 *   - `persistence/secrets-io.ts` is the SOLE writer of the secrets file and the
 *     SOLE caller of `atomicWriteSecretJson`, the writer that names the mode of
 *     the file each time (D-PO4-01).
 *
 * This test locks ownership at the architecture level so the seams cannot
 * be bypassed as new code paths are added. A new orchestrator or
 * reconcile-path file CANNOT grow
 * a call to `atomicWriteJson(<baseConfigJsonPath>, ...)` without either being
 * added to `ALLOWED_CONFIG_JSON_WRITERS` (which forces an explicit edit to
 * the sibling 'exactly N' assertion below in the same commit) or being
 * caught at CI time.
 *
 * Shape: mirrors `test/architecture/no-shell-out.test.ts` -- recursive walk
 * of every `.ts` file under `extensions/pi-claude-marketplace/`, regex-based
 * detection of forbidden call patterns, plus a sibling 'exactly N'
 * assertion that pins the allow-list literally so silent widening is caught.
 *
 * Forbidden call patterns (regex on the source text), each for
 * `atomicWriteJson` and for `writeCacheJson`:
 *   - `atomicWriteJson(<...>stateJsonPath, ...)`         outside ALLOWED_STATE_JSON_WRITERS
 *   - `atomicWriteJson(<...>baseConfigJsonPath, ...)`    outside ALLOWED_CONFIG_JSON_WRITERS
 *   - `atomicWriteJson(<...>localConfigJsonPath, ...)`   outside ALLOWED_CONFIG_JSON_WRITERS
 *   - `atomicWriteJson(<...>secretsJsonPath, ...)`       outside ALLOWED_SECRETS_JSON_WRITERS
 *
 * No file at all may write the secrets file with `atomicWriteJson`,
 * `atomicWriteText`, or `writeCacheJson`, because none of them names its mode.
 *
 * The `<...>` matches an optional `<identifier>.` prefix (e.g.
 * `loc.stateJsonPath`, `locations.baseConfigJsonPath`) AND the bare-identifier
 * form (e.g. `stateJsonPath`). The current legitimate callsites use both
 * shapes: `state-io.ts::saveState` passes a bare `stateJsonPath` local;
 * `config-io.ts::saveConfig` passes a bare `filePath` parameter (which the
 * regex deliberately does NOT match -- `config-io.ts` is on the allow-list).
 *
 * Why path-name-specific patterns and not a coarse `atomicWriteJson(` walk:
 * other modules write other JSON files entirely with it (mcp-adapter.json,
 * agents-index.json). The patterns also match `writeCacheJson`, the writer for
 * files that can be rebuilt, which the status cache uses. A coarse walk
 * forbidding any `atomicWriteJson(` callsite outside the SPLIT-02 allow-list would
 * incorrectly flag every one of them. The path-name-specific patterns scope
 * enforcement to ONLY the protected files (state.json / claude-plugins.json
 * / claude-plugins.local.json / claude-plugins.secrets.json) without false
 * positives. `atomicWriteSecretJson` has one legitimate caller, so the gate
 * does forbid every other callsite of it.
 *
 * Known limitation (accepted): a hypothetical offender that aliases the
 * protected path into a differently-named local (e.g.
 * `const x = loc.stateJsonPath; atomicWriteJson(x, ...);`) would slip the
 * regex. This is an accepted residual risk -- the 'exactly N' sibling
 * assertions keep the allow-list visible in code review, and adding a new
 * writer is conspicuous enough that the alias pattern is implausible
 * without intent.
 *
 * Adding a writer to an allow-list MUST update BOTH:
 *   1. the matching `ALLOWED_*_WRITERS` ReadonlySet below, AND
 *   2. the matching 'exactly N' sibling assertion's literal array,
 * in the SAME commit. Code review catches the role-split intent (a new
 * state-file writer in ALLOWED_STATE_JSON_WRITERS, a new config-file writer
 * in ALLOWED_CONFIG_JSON_WRITERS, a new secrets-file writer in
 * ALLOWED_SECRETS_JSON_WRITERS).
 */

/**
 * The write-seam group in its declared order: the sole state-file writer, then
 * the sole config-file writer, then the sole secrets-file writer. The 'exactly N' assertions below pin each
 * allow-list by its whole subpath under the extension root, so a member
 * reordered, added, or dropped in the registry lands in the wrong allow-list
 * loudly rather than silently widening one (D-07-03). A basename would not:
 * an entry repointed at a different module of the same name re-aims the
 * allow-list and leaves the pin green.
 */
const [STATE_IO_REL, CONFIG_IO_REL, SECRETS_IO_REL] = STATE_WRITE_SEAM_TARGETS;

const ALLOWED_STATE_JSON_WRITERS: ReadonlySet<string> = new Set([STATE_IO_REL]);

const ALLOWED_CONFIG_JSON_WRITERS: ReadonlySet<string> = new Set([CONFIG_IO_REL]);

const ALLOWED_SECRETS_JSON_WRITERS: ReadonlySet<string> = new Set([SECRETS_IO_REL]);

async function* walkTsFiles(dir: string): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walkTsFiles(full);
    } else if (entry.isFile() && full.endsWith(".ts")) {
      yield full;
    }
  }
}

// Regex notes:
//   - `(?:\w+\.)?` allows an optional `<identifier>.` member-access prefix
//     so `loc.stateJsonPath` / `locations.baseConfigJsonPath` match alongside
//     the bare-identifier callsite shape (`stateJsonPath`).
//   - `\b` word-boundary on the right prevents accidental matches on
//     `stateJsonPathLegacy` or similar suffixed identifiers.
const FORBIDDEN_STATE_JSON_PATTERN =
  /(?:atomicWriteJson|writeCacheJson)\(\s*(?:\w+\.)?stateJsonPath\b/;
const FORBIDDEN_BASE_CONFIG_JSON_PATTERN =
  /(?:atomicWriteJson|writeCacheJson)\(\s*(?:\w+\.)?baseConfigJsonPath\b/;
const FORBIDDEN_LOCAL_CONFIG_JSON_PATTERN =
  /(?:atomicWriteJson|writeCacheJson)\(\s*(?:\w+\.)?localConfigJsonPath\b/;

// No file is exempt from the first pattern: these writers name no mode.
const FORBIDDEN_MODELESS_SECRETS_JSON_PATTERN =
  /(?:atomicWriteJson|atomicWriteText|writeCacheJson)\(\s*(?:\w+\.)?secretsJsonPath\b/;
const FORBIDDEN_SECRET_WRITER_CALL_PATTERN = /(?<!export async function )\batomicWriteSecretJson\(/;

test("SPLIT-02: only saveConfig writes claude-plugins.json / claude-plugins.local.json", async () => {
  // arrange
  assert.ok(
    STATE_WRITE_SEAM_TARGETS.length > 0,
    "D-07-03: an empty STATE_WRITE_SEAM_TARGETS leaves both allow-lists empty, so the walk below would flag every file or exempt none of the real seams.",
  );

  const offenders: string[] = [];
  let walked = 0;

  // act
  for await (const file of walkTsFiles(EXTENSION_ROOT)) {
    walked += 1;
    const rel = path.relative(REPO_ROOT, file);
    if (ALLOWED_CONFIG_JSON_WRITERS.has(rel)) {
      continue;
    }

    const source = await readFile(file, "utf8");
    if (FORBIDDEN_BASE_CONFIG_JSON_PATTERN.test(source)) {
      offenders.push(`${rel} matches ${String(FORBIDDEN_BASE_CONFIG_JSON_PATTERN)}`);
    }

    if (FORBIDDEN_LOCAL_CONFIG_JSON_PATTERN.test(source)) {
      offenders.push(`${rel} matches ${String(FORBIDDEN_LOCAL_CONFIG_JSON_PATTERN)}`);
    }
  }

  // assert
  assert.ok(
    walked > 0,
    `D-07-03: walked ${EXTENSION_ROOT_REL} and found no .ts files -- a walk over zero files is a gate reporting success over nothing.`,
  );
  assert.deepStrictEqual(
    offenders,
    [],
    `SPLIT-02 violation: an atomicWriteJson(...) call targets claude-plugins.json or claude-plugins.local.json outside persistence/config-io.ts::saveConfig:\n  ${offenders.join("\n  ")}\n  (saveConfig is the SOLE sanctioned writer -- it runs assertPathInside(scopeRoot, filePath, ...) BEFORE atomicWriteJson per NFR-10. Bypassing it would open the path-traversal hole the seam was designed to close. If you intentionally need a new writer, add it to ALLOWED_CONFIG_JSON_WRITERS above AND update the matching 'exactly N' sibling assertion in this file in the same commit.)`,
  );
});

test("SPLIT-02: only saveState writes state.json", async () => {
  // arrange
  const offenders: string[] = [];
  let walked = 0;

  // act
  for await (const file of walkTsFiles(EXTENSION_ROOT)) {
    walked += 1;
    const rel = path.relative(REPO_ROOT, file);
    if (ALLOWED_STATE_JSON_WRITERS.has(rel)) {
      continue;
    }

    const source = await readFile(file, "utf8");
    if (FORBIDDEN_STATE_JSON_PATTERN.test(source)) {
      offenders.push(`${rel} matches ${String(FORBIDDEN_STATE_JSON_PATTERN)}`);
    }
  }

  // assert
  assert.ok(
    walked > 0,
    `D-07-03: walked ${EXTENSION_ROOT_REL} and found no .ts files -- a walk over zero files is a gate reporting success over nothing.`,
  );
  assert.deepStrictEqual(
    offenders,
    [],
    `SPLIT-02 violation: an atomicWriteJson(...) call targets state.json outside persistence/state-io.ts::saveState:\n  ${offenders.join("\n  ")}\n  (saveState revalidates the in-memory state against STATE_SCHEMA before writing; bypassing it would skip that revalidation. If you intentionally need a new writer, add it to ALLOWED_STATE_JSON_WRITERS above AND update the matching 'exactly N' sibling assertion in this file in the same commit.)`,
  );
});

test("D-PO4-01: only secrets-io.ts writes claude-plugins.secrets.json, with the writer that names the mode", async () => {
  // arrange
  const offenders: string[] = [];
  const secretWriterCallers: string[] = [];

  // act
  for await (const file of walkTsFiles(EXTENSION_ROOT)) {
    const rel = path.relative(REPO_ROOT, file);
    const source = await readFile(file, "utf8");
    if (FORBIDDEN_MODELESS_SECRETS_JSON_PATTERN.test(source)) {
      offenders.push(rel);
    }

    if (FORBIDDEN_SECRET_WRITER_CALL_PATTERN.test(source)) {
      secretWriterCallers.push(rel);
    }
  }

  // assert
  assert.deepStrictEqual(
    offenders,
    [],
    "D-PO4-01 violation: a writer that names no mode targets secretsJsonPath, so the file could keep a mode that other users can read. Write it through persistence/secrets-io.ts.",
  );
  assert.deepStrictEqual(
    secretWriterCallers,
    [...ALLOWED_SECRETS_JSON_WRITERS],
    "D-PO4-01 violation: atomicWriteSecretJson(...) is called outside persistence/secrets-io.ts, whose writers take only a content that was read under the lock and check the path first (NFR-10).",
  );
});

// 'Exactly N' sibling assertions: the literal arrays force any future widener
// to update BOTH the ReadonlySet allow-list above AND the matching literal
// expectation here in the SAME commit. Silent widening is caught in CI. The
// expectation is spelled relative to the extension root because the full paths
// are owned by STATE_WRITE_SEAM_TARGETS (D-07-05); comparing the allow-list
// against the same registry group it was built from would pin nothing.

test("SPLIT-02 whitelist: exactly the named writers may write state.json", () => {
  // arrange
  const expectedWriters = ["persistence/state-io.ts"];

  // act
  const stateWriters = [...ALLOWED_STATE_JSON_WRITERS]
    .map((rel) => path.relative(EXTENSION_ROOT_REL, rel))
    .sort();

  // assert
  assert.deepStrictEqual(stateWriters, expectedWriters);
});

test("SPLIT-02 whitelist: exactly one file may write claude-plugins.json files", () => {
  // arrange
  const expectedWriters = ["persistence/config-io.ts"];

  // act
  const configWriters = [...ALLOWED_CONFIG_JSON_WRITERS]
    .map((rel) => path.relative(EXTENSION_ROOT_REL, rel))
    .sort();

  // assert
  assert.deepStrictEqual(configWriters, expectedWriters);
});

test("SPLIT-02 whitelist: exactly one file may write claude-plugins.secrets.json", () => {
  // arrange
  const expectedWriters = ["persistence/secrets-io.ts"];

  // act
  const secretsWriters = [...ALLOWED_SECRETS_JSON_WRITERS]
    .map((rel) => path.relative(EXTENSION_ROOT_REL, rel))
    .sort();

  // assert
  assert.deepStrictEqual(secretsWriters, expectedWriters);
});
