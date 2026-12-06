import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { otherGenerationScopes } from "../../extensions/pi-claude-marketplace/orchestrators/state-generation.ts";
import { STATE_SCHEMA_VERSION } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { HermeticEnvironment } from "../platform/hermetic-environment.ts";

function extensionRootOf(environment: HermeticEnvironment, scope: "user" | "project"): string {
  const scopeRoot = scope === "user" ? environment.agentDir : path.join(environment.cwd, ".pi");
  return path.join(scopeRoot, "pi-claude-marketplace");
}

async function writeStateBytes(extensionRoot: string, bytes: string): Promise<string> {
  await mkdir(extensionRoot, { recursive: true });
  const stateJsonPath = path.join(extensionRoot, "state.json");
  await writeFile(stateJsonPath, bytes, "utf8");
  return stateJsonPath;
}

test("reports no scope when neither scope has a state.json", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "state-generation-none-");

  // act
  const others = await otherGenerationScopes(environment.cwd);

  // assert
  assert.deepStrictEqual(others, []);
});

test("reports no scope for a state.json this build reads", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "state-generation-readable-");
  await writeStateBytes(
    extensionRootOf(environment, "project"),
    `{"schemaVersion":${STATE_SCHEMA_VERSION},"marketplaces":{}}\n`,
  );

  // act
  const others = await otherGenerationScopes(environment.cwd);

  // assert
  assert.deepStrictEqual(others, []);
});

for (const scope of ["project", "user"] as const) {
  test(`reports the ${scope} scope of another generation with the value it found (GEN-03)`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, `state-generation-${scope}-`);
    await writeStateBytes(
      extensionRootOf(environment, scope),
      '{"schemaVersion":99,"marketplaces":{}}\n',
    );

    // act
    const others = await otherGenerationScopes(environment.cwd);

    // assert
    assert.deepStrictEqual(others, [{ scope, found: "99" }]);
  });
}

test("reports both scopes of another generation, project first, and leaves their bytes", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "state-generation-both-");
  const projectBytes = '{"schemaVersion":"4","marketplaces":{}}\n';
  const userBytes = '{"schemaVersion":5,"marketplaces":{}}\n';
  const projectStatePath = await writeStateBytes(
    extensionRootOf(environment, "project"),
    projectBytes,
  );
  const userStatePath = await writeStateBytes(extensionRootOf(environment, "user"), userBytes);

  // act
  const others = await otherGenerationScopes(environment.cwd);

  // assert
  assert.deepStrictEqual(others, [
    { scope: "project", found: "unknown" },
    { scope: "user", found: "5" },
  ]);
  assert.strictEqual(await readFile(projectStatePath, "utf8"), projectBytes);
  assert.strictEqual(await readFile(userStatePath, "utf8"), userBytes);
});

test("ignores a state.json that is not valid JSON", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "state-generation-invalid-");
  await writeStateBytes(extensionRootOf(environment, "project"), "{not json\n");

  // act
  const others = await otherGenerationScopes(environment.cwd);

  // assert
  assert.deepStrictEqual(others, []);
});

test("ignores a read that fails with another error", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "state-generation-failing-read-");

  // act
  const others = await otherGenerationScopes(environment.cwd, {
    read: () => Promise.reject(new Error("read failed")),
  });

  // assert
  assert.deepStrictEqual(others, []);
});

test("reads each scope once, project first, with no migration write", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "state-generation-reads-");
  const reads: Array<{ extensionRoot: string; persistMigration: false }> = [];

  // act
  await otherGenerationScopes(environment.cwd, {
    read: (extensionRoot, options) => {
      reads.push({ extensionRoot, persistMigration: options.persistMigration });
      return Promise.resolve(undefined);
    },
  });

  // assert
  assert.deepStrictEqual(reads, [
    { extensionRoot: extensionRootOf(environment, "project"), persistMigration: false },
    { extensionRoot: extensionRootOf(environment, "user"), persistMigration: false },
  ]);
});

test("reads only the asked scopes", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "state-generation-asked-");
  await writeStateBytes(
    extensionRootOf(environment, "project"),
    '{"schemaVersion":99,"marketplaces":{}}\n',
  );
  await writeStateBytes(
    extensionRootOf(environment, "user"),
    '{"schemaVersion":99,"marketplaces":{}}\n',
  );

  // act
  const others = await otherGenerationScopes(environment.cwd, { scopes: ["user"] });

  // assert
  assert.deepStrictEqual(others, [{ scope: "user", found: "99" }]);
});
