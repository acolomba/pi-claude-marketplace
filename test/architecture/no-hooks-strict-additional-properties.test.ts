// Architecture-level defense-in-depth gate for the HOOK-03 lenient stance.
//
// The companion hooks-foundation.test.ts walks the introspected
// `HOOKS_CONFIG_SCHEMA` JSON-Schema for `additionalProperties: false`.
// This file pins a complementary source-text gate: the literal string
// `additionalProperties: false` must never appear in
// `domain/components/hooks.ts` source code. The textual gate blocks an
// `as unknown as never` cast or any other one-liner that could slip a
// strict gate into the TypeBox schema without being visible in the
// introspected JSON-Schema output.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { HOOKS_SCHEMA_TARGETS } from "./gate-targets.ts";
import { REPO_ROOT } from "./source-scan.ts";

const HOOKS_SCHEMA_REL = HOOKS_SCHEMA_TARGETS[0];
const HOOKS_TS_PATH = path.join(REPO_ROOT, HOOKS_SCHEMA_REL);

/**
 * Strip line + block comments so a doc-comment that legally mentions the
 * forbidden token (e.g. explaining the HOOK-03 lenient stance) does not
 * false-positive.
 */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "") // block comments
    .replace(/^\s*\/\/.*$/gm, ""); // full-line line comments
}

test("HOOK-03: hooks.ts source never carries 'additionalProperties: false' (defense-in-depth)", async () => {
  // arrange
  assert.ok(
    HOOKS_SCHEMA_TARGETS.length > 0,
    "D-07-03: an empty target group leaves this gate reading nothing and reporting absence over zero files.",
  );

  const src = await readFile(HOOKS_TS_PATH, "utf8");

  // act
  const stripped = stripComments(src);
  const carriesStrictAdditionalProperties = /additionalProperties\s*:\s*false/.test(stripped);

  // assert
  assert.equal(
    carriesStrictAdditionalProperties,
    false,
    "domain/components/hooks.ts must NOT carry `additionalProperties: false` anywhere",
  );
});
