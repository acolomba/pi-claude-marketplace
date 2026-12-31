import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import {
  type PluginConfigEntry,
  type ScopeConfig,
  isDeclaredEnabled,
  loadConfig,
  saveConfig,
} from "../../extensions/pi-claude-marketplace/persistence/config-io.ts";

void ({
  schemaVersion: 1,
  marketplaces: { tools: { source: "acme/tools", autoupdate: true } },
  plugins: { "reviewer@tools": { enabled: false } },
} satisfies ScopeConfig);
// @ts-expect-error schema version 2 belongs to a successor file
void ({ schemaVersion: 2 } satisfies ScopeConfig);
void ({ autoapply: true } satisfies ScopeConfig);
// @ts-expect-error AAP-01: autoapply is a boolean
void ({ autoapply: "yes" } satisfies ScopeConfig);

describe("isDeclaredEnabled", () => {
  test("treats an absent flag as enabled", () => {
    // arrange
    const entry = {} satisfies PluginConfigEntry;

    // act
    const enabled = isDeclaredEnabled(entry);

    // assert
    assert.strictEqual(enabled, true);
  });

  test("treats a true flag as enabled", () => {
    // arrange
    const entry = { enabled: true } as const;

    // act
    const enabled = isDeclaredEnabled(entry);

    // assert
    assert.strictEqual(enabled, true);
  });

  test("treats only a false flag as disabled", () => {
    // arrange
    const entry = { enabled: false } as const;

    // act
    const enabled = isDeclaredEnabled(entry);

    // assert
    assert.strictEqual(enabled, false);
  });
});

describe("loadConfig", () => {
  for (const { config, detail } of [
    {
      config: { skillListingBudgetFraction: 0 },
      detail: "/skillListingBudgetFraction: must be > 0",
    },
    {
      config: { skillListingBudgetFraction: 1.1 },
      detail: "/skillListingBudgetFraction: must be <= 1",
    },
    { config: { skillListingMaxDescChars: 0 }, detail: "/skillListingMaxDescChars: must be >= 1" },
    {
      config: { skillListingMaxDescChars: 1.5 },
      detail: "/skillListingMaxDescChars: must be integer",
    },
    { config: { outputStyle: null }, detail: "/outputStyle: must be string" },
  ]) {
    test(`rejects an invalid prompt setting ${JSON.stringify(config)}`, async (t) => {
      // arrange
      const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-prompt-"));
      t.after(() => rm(scopeRoot, { recursive: true, force: true }));
      const filePath = path.join(scopeRoot, "claude-plugins.json");
      await writeFile(filePath, JSON.stringify(config));

      // act
      const result = await loadConfig(filePath);

      // assert
      assert.deepStrictEqual(result, {
        status: "invalid",
        filePath,
        error: `schema validation failed: ${detail}`,
      });
    });
  }

  for (const { role, config } of [
    { role: "empty lists", config: { allowedHttpHookUrls: [], httpHookAllowedEnvVars: [] } },
    {
      role: "string lists as written",
      config: {
        allowedHttpHookUrls: ["https://Hooks.invalid/*", ""],
        httpHookAllowedEnvVars: ["TOKEN", "TOKEN"],
        future: true,
      },
    },
  ]) {
    test(`keeps HTTP hook settings with ${role}`, async (t) => {
      // arrange
      const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-http-"));
      t.after(() => rm(scopeRoot, { recursive: true, force: true }));
      const filePath = path.join(scopeRoot, "claude-plugins.json");
      await writeFile(filePath, JSON.stringify(config));

      // act
      const loaded = await loadConfig(filePath);

      // assert
      assert.deepStrictEqual(loaded, { status: "valid", filePath, config });
    });
  }

  for (const key of ["allowedHttpHookUrls", "httpHookAllowedEnvVars"]) {
    for (const { value, detail } of [
      { value: null, detail: ": must be array" },
      { value: "token", detail: ": must be array" },
      { value: ["token", 1], detail: "/1: must be string" },
    ]) {
      test(`rejects the whole config when ${key} is ${JSON.stringify(value)}`, async (t) => {
        // arrange
        const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-invalid-http-"));
        t.after(() => rm(scopeRoot, { recursive: true, force: true }));
        const filePath = path.join(scopeRoot, "claude-plugins.local.json");
        await writeFile(filePath, JSON.stringify({ [key]: value }));

        // act
        const loaded = await loadConfig(filePath);

        // assert
        assert.deepStrictEqual(loaded, {
          status: "invalid",
          filePath,
          error: `schema validation failed: /${key}${detail}`,
        });
      });
    }
  }

  test("accepts a complete version-1 config", async (t) => {
    // arrange
    const config = {
      schemaVersion: 1,
      marketplaces: { tools: { source: "acme/tools", autoupdate: true } },
      plugins: { "reviewer@tools": { enabled: true } },
    } as const;

    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-complete-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await writeFile(filePath, JSON.stringify(config));

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "valid",
      filePath,
      config: {
        schemaVersion: 1,
        marketplaces: { tools: { source: "acme/tools", autoupdate: true } },
        plugins: { "reviewer@tools": { enabled: true } },
      },
    });
  });
  test("returns the complete absent result for a missing file", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-absent-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, { status: "absent" });
  });

  test("returns a complete ordinary version-1 config", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-valid-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await writeFile(
      filePath,
      `{
  "schemaVersion": 1,
  "marketplaces": {
    "tools": {
      "source": "acme/tools",
      "autoupdate": false
    }
  },
  "plugins": {
    "reviewer@tools": {
      "enabled": true
    }
  }
}`,
    );
    const expectedConfig = {
      schemaVersion: 1,
      marketplaces: { tools: { source: "acme/tools", autoupdate: false } },
      plugins: { "reviewer@tools": { enabled: true } },
    };

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "valid",
      filePath,
      config: expectedConfig,
    });
  });

  test("keeps unknown top-level and entry fields visible", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-forward-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await writeFile(
      filePath,
      `{
  "futureRoot": "retained",
  "marketplaces": {
    "tools": {
      "source": "acme/tools",
      "futureMarketplace": 7
    }
  },
  "plugins": {
    "reviewer@tools": {
      "futurePlugin": true
    }
  }
}`,
    );
    const expectedConfig = {
      futureRoot: "retained",
      marketplaces: {
        tools: { source: "acme/tools", futureMarketplace: 7 },
      },
      plugins: {
        "reviewer@tools": { futurePlugin: true },
      },
    };

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "valid",
      filePath,
      config: expectedConfig,
    });
  });

  test("returns a complete valid result for an empty object", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-empty-object-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await writeFile(filePath, "{}");

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "valid",
      filePath,
      config: {},
    });
  });

  test("returns a complete parse failure for a zero-byte file", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-zero-byte-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await writeFile(filePath, "");

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "invalid",
      filePath,
      error: "JSON parse failed: the file ends too early",
    });
  });

  test("returns a complete parse failure for malformed JSON", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-malformed-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await writeFile(filePath, "{not json");

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "invalid",
      filePath,
      error: "JSON parse failed at line 1, column 2",
    });
  });

  for (const { position, raw } of [
    { position: "a whole short file", raw: "marker" },
    { position: "a value", raw: '{"a": marker}' },
    { position: "the start of a long file", raw: `{"a": marker, "b": "${"x".repeat(60)}"}` },
    {
      position: "the middle of a long file",
      raw: `{"b": "${"x".repeat(60)}", "a": marker, "c": 1}`,
    },
    { position: "the end of a long file", raw: `{"b": "${"x".repeat(60)}", "a": marker}` },
  ]) {
    test(`D-PO1-09: quotes nothing of the file for a text at ${position}`, async (t) => {
      // arrange
      const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-quote-"));
      t.after(() => rm(scopeRoot, { recursive: true, force: true }));
      const filePath = path.join(scopeRoot, "claude-plugins.json");
      await writeFile(filePath, raw);

      // act
      const loadedConfig = await loadConfig(filePath);

      // assert
      assert.deepStrictEqual(loadedConfig, {
        status: "invalid",
        filePath,
        error: "JSON parse failed",
      });
    });
  }

  test("reports the line and the column of a later line", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-later-line-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await writeFile(filePath, '{\n  "plugins": {}\n  "marketplaces": {}\n}\n');

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "invalid",
      filePath,
      error: "JSON parse failed at line 3, column 3",
    });
  });

  test("returns the root validator detail for null", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-null-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await writeFile(filePath, "null");

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "invalid",
      filePath,
      error: "schema validation failed: <root>: must be object",
    });
  });

  test("rejects the adjacent schema version with its complete detail", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-version-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await writeFile(filePath, '{"schemaVersion":2}');

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "invalid",
      filePath,
      error: "schema validation failed: /schemaVersion: must be equal to constant",
    });
  });

  for (const autoapply of [true, false]) {
    test(`AAP-01: keeps an autoapply of ${String(autoapply)}`, async (t) => {
      // arrange
      const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-autoapply-"));
      t.after(() => rm(scopeRoot, { recursive: true, force: true }));
      const filePath = path.join(scopeRoot, "claude-plugins.json");
      await writeFile(filePath, JSON.stringify({ autoapply }));

      // act
      const loadedConfig = await loadConfig(filePath);

      // assert
      assert.deepStrictEqual(loadedConfig, { status: "valid", filePath, config: { autoapply } });
    });
  }

  for (const bytes of ['{"autoapply":"yes"}', '{"autoapply":1}', '{"autoapply":null}']) {
    test(`AAP-01 / D-03: rejects the non-boolean autoapply ${bytes}`, async (t) => {
      // arrange
      const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-autoapply-bad-"));
      t.after(() => rm(scopeRoot, { recursive: true, force: true }));
      const filePath = path.join(scopeRoot, "claude-plugins.json");
      await writeFile(filePath, bytes);

      // act
      const loadedConfig = await loadConfig(filePath);

      // assert
      assert.deepStrictEqual(loadedConfig, {
        status: "invalid",
        filePath,
        error: "schema validation failed: /autoapply: must be boolean",
      });
    });
  }

  test("returns the complete ordinary read failure", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-read-failure-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    await mkdir(filePath);
    // The runtime owns the errno wording and later majors append the offending path to it, so the
    // expectation reads the sentence back from the same failing read. The failure's IDENTITY is not
    // runtime-owned and is pinned here rather than left to the composition: the probe is the same
    // read production makes, so it moves with whatever is on disk. A fixture that drifted to a
    // missing file would report ENOENT on both sides and leave this case green against a different
    // failure entirely.
    const readFailure = await readFile(filePath, "utf8").catch((error: unknown) => {
      const errno = error as NodeJS.ErrnoException;
      assert.deepStrictEqual(
        { code: errno.code, syscall: errno.syscall },
        { code: "EISDIR", syscall: "read" },
      );
      return errno.message;
    });

    // act
    const loadedConfig = await loadConfig(filePath);

    // assert
    assert.deepStrictEqual(loadedConfig, {
      status: "invalid",
      filePath,
      error: `read failed: ${readFailure}`,
    });
  });
});

describe("saveConfig", () => {
  test("writes exact two-space JSON bytes inside the scope root", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-save-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "nested", "claude-plugins.json");
    await mkdir(path.dirname(filePath), { recursive: true });
    const config = {
      schemaVersion: 1,
      marketplaces: {
        tools: { source: "acme/tools", autoupdate: true },
      },
      plugins: {
        "reviewer@tools": { enabled: false },
      },
    } satisfies ScopeConfig;
    const expectedBytes = `{
  "schemaVersion": 1,
  "marketplaces": {
    "tools": {
      "source": "acme/tools",
      "autoupdate": true
    }
  },
  "plugins": {
    "reviewer@tools": {
      "enabled": false
    }
  }
}
`;

    // act
    await saveConfig(filePath, config, scopeRoot);
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });

  test("returns the exact bytes it wrote", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(tmpdir(), "config-io-save-bytes-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const config = {
      schemaVersion: 1,
      plugins: { "reviewer@tools": {} },
    } satisfies ScopeConfig;
    const expectedText = `{
  "schemaVersion": 1,
  "plugins": {
    "reviewer@tools": {}
  }
}
`;

    // act
    const written = await saveConfig(filePath, config, scopeRoot);

    // assert
    assert.deepStrictEqual(
      { written: written.toString("utf8"), file: await readFile(filePath, "utf8") },
      { written: expectedText, file: expectedText },
    );
  });

  test("rejects invalid data before containment and preserves existing bytes", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(tmpdir(), "config-io-invalid-save-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const scopeRoot = path.join(directory, "scope");
    const filePath = path.join(directory, "outside", "claude-plugins.json");
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, "unchanged invalid save\n");
    const invalidConfig: ScopeConfig = {};
    Object.assign(invalidConfig, { marketplaces: "not an object" });
    let saveError: unknown;

    // act
    try {
      await saveConfig(filePath, invalidConfig, scopeRoot);
    } catch (error) {
      saveError = error;
    }

    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.ok(saveError instanceof Error);
    assert.deepStrictEqual(
      { name: saveError.name, message: saveError.message },
      {
        name: "Error",
        message:
          "saveConfig refused: in-memory config failed schema validation: /marketplaces: must be object",
      },
    );
    assert.strictEqual(configBytes, "unchanged invalid save\n");
  });

  test("rejects an escaping path before replacement and preserves existing bytes", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(tmpdir(), "config-io-containment-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const scopeRoot = path.join(directory, "scope");
    const filePath = path.join(directory, "outside", "claude-plugins.json");
    await mkdir(scopeRoot, { recursive: true });
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, "unchanged containment\n");
    const config = { schemaVersion: 1 } satisfies ScopeConfig;
    const expectedError = {
      name: "PathContainmentError",
      message: `saveConfig escapes ${scopeRoot} (resolved: ${filePath}).`,
      parent: scopeRoot,
      child: filePath,
    };
    let containmentError: unknown;

    // act
    try {
      await saveConfig(filePath, config, scopeRoot);
    } catch (error) {
      containmentError = error;
    }

    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.ok(containmentError instanceof Error);
    assert.ok("parent" in containmentError);
    assert.ok("child" in containmentError);
    assert.deepStrictEqual(
      {
        name: containmentError.name,
        message: containmentError.message,
        parent: containmentError.parent,
        child: containmentError.child,
      },
      expectedError,
    );
    assert.strictEqual(configBytes, "unchanged containment\n");
  });
});
