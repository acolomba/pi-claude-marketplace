import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import ts from "typescript";

import {
  type BatchedConfigPatch,
  deleteMarketplaceConfigEntryWithCascade,
  deletePluginConfigEntries,
  deletePluginConfigEntry,
  renamePluginConfigEntries,
  withPluginKeyChanges,
  writeAutoapplyConfig,
  writeBatchedConfigEntries,
  writeMarketplaceConfigEntry,
  writePluginConfigEntry,
  writePluginOptions,
} from "../../extensions/pi-claude-marketplace/persistence/config-write-back.ts";

import type { OptionOwner } from "../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type { ScopeConfig } from "../../extensions/pi-claude-marketplace/persistence/config-io.ts";

const CONFIG_WRITE_BACK_SOURCE_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../extensions/pi-claude-marketplace/persistence/config-write-back.ts",
);

describe("writeMarketplaceConfigEntry", () => {
  test("replacing a catalog drops its header command", async (t) => {
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-replace-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const file = path.join(scopeRoot, "claude-plugins.json");
    const current = {
      marketplaces: {
        tools: { source: "https://old.example/tools.json", options: { headersHelper: "old" } },
      },
    };
    await writeMarketplaceConfigEntry(current, file, scopeRoot, "tools", { source: "acme/tools" });
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), {
      schemaVersion: 1,
      marketplaces: { tools: { source: "acme/tools" } },
    });
  });

  test("patches one marketplace and writes one complete validated document", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-marketplace-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const currentLiteral = {
      schemaVersion: 1,
      futureRoot: "retained root",
      marketplaces: {
        tools: {
          source: "acme/tools",
          autoupdate: false,
          futureMarketplace: "retained entry",
        },
        adjacent: { source: "acme/adjacent", autoupdate: true },
      },
      plugins: {
        "reviewer@tools": { enabled: false },
      },
    } as const;
    const current: ScopeConfig = currentLiteral;
    const patch = { autoupdate: true } as const;
    const expectedBytes = `{
  "schemaVersion": 1,
  "futureRoot": "retained root",
  "marketplaces": {
    "tools": {
      "source": "acme/tools",
      "autoupdate": true,
      "futureMarketplace": "retained entry"
    },
    "adjacent": {
      "source": "acme/adjacent",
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
    await writeMarketplaceConfigEntry(current, filePath, scopeRoot, "tools", patch);
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });

  test("creates an absent marketplace without removing the plugin map", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-new-market-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = {
      schemaVersion: 1,
      allowedHttpHookUrls: ["https://Hooks.invalid/*"],
      httpHookAllowedEnvVars: [],
      plugins: { "reviewer@other": { enabled: false } },
    } satisfies ScopeConfig;
    const patch = { source: "acme/tools", autoupdate: true } as const;
    const expectedBytes = `{
  "schemaVersion": 1,
  "allowedHttpHookUrls": [
    "https://Hooks.invalid/*"
  ],
  "httpHookAllowedEnvVars": [],
  "plugins": {
    "reviewer@other": {
      "enabled": false
    }
  },
  "marketplaces": {
    "tools": {
      "source": "acme/tools",
      "autoupdate": true
    }
  }
}
`;

    // act
    await writeMarketplaceConfigEntry(current, filePath, scopeRoot, "tools", patch);
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });

  test("rejects an incomplete absent marketplace before creating a file", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-invalid-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = { schemaVersion: 1 } satisfies ScopeConfig;
    let configError: unknown;

    // act
    try {
      await writeMarketplaceConfigEntry(current, filePath, scopeRoot, "tools", {
        autoupdate: true,
      });
    } catch (error) {
      configError = error;
    }

    const readError = await readFile(filePath, "utf8").catch((error: unknown) => error);

    // assert
    assert.ok(configError instanceof Error);
    assert.deepStrictEqual(
      { name: configError.name, message: configError.message },
      {
        name: "Error",
        message:
          "saveConfig refused: in-memory config failed schema validation: /marketplaces/tools: must have required properties source",
      },
    );
    assert.ok(readError instanceof Error);
    assert.ok("code" in readError);
    assert.strictEqual(readError.code, "ENOENT");
  });
});

describe("writeAutoapplyConfig", () => {
  for (const autoapply of [true, false]) {
    test(`clears autoapply when it is ${autoapply} and keeps every other member`, async (t) => {
      // arrange
      const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-clear-autoapply-"));
      t.after(() => rm(scopeRoot, { recursive: true, force: true }));
      const filePath = path.join(scopeRoot, "claude-plugins.json");
      const current = { autoapply, plugins: { "demo@tools": {} }, future: 1 };
      await writeFile(filePath, JSON.stringify(current));

      // act
      await writeAutoapplyConfig(current, filePath, scopeRoot, "inherit");

      // assert
      assert.strictEqual(
        await readFile(filePath, "utf8"),
        `{
  "plugins": {
    "demo@tools": {}
  },
  "future": 1
}
`,
      );
      assert.deepStrictEqual(current, { autoapply, plugins: { "demo@tools": {} }, future: 1 });
    });
  }

  test("leaves the same file in place when it has no autoapply key", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-clear-unset-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.local.json");
    const bytes = '{ "plugins" : {}   }';
    await writeFile(filePath, bytes);
    const before = await stat(filePath);

    // act
    await writeAutoapplyConfig({ plugins: {} }, filePath, scopeRoot, "inherit");

    // assert
    assert.strictEqual(await readFile(filePath, "utf8"), bytes);
    assert.strictEqual((await stat(filePath)).ino, before.ino);
  });

  test("AAP-04: sets autoapply and keeps every other member, unknown keys included", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-autoapply-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.local.json");
    const current = JSON.parse(
      '{"plugins":{"reviewer@tools":{}},"autoapply":true,"future":1,' +
        '"allowedHttpHookUrls":[],"httpHookAllowedEnvVars":["TOKEN","TOKEN"]}',
    ) as ScopeConfig;
    const expectedBytes = `{
  "plugins": {
    "reviewer@tools": {}
  },
  "autoapply": false,
  "future": 1,
  "allowedHttpHookUrls": [],
  "httpHookAllowedEnvVars": [
    "TOKEN",
    "TOKEN"
  ],
  "schemaVersion": 1
}
`;

    // act
    await writeAutoapplyConfig(current, filePath, scopeRoot, false);
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });
});

/** The plugin `demo` of the marketplace `tools`, which stands in a folder. */
const DEMO: OptionOwner = {
  id: "demo@tools",
  key: "demo@/marketplaces/tools",
  marketplace: "tools",
};

describe("writePluginOptions", () => {
  test("D-PO1-01: sets the given options and keeps every other member at each depth in its place", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-options-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = JSON.parse(
      '{"future":{"kept":true},"pluginConfigs":{"other@/marketplaces/tools":{"options":{"mode":"other"}},' +
        '"demo@/marketplaces/tools":{"options":{"dropped":"kept","mode":"fast","region":"eu"},"future":[1]},' +
        '"future":"kept"},"plugins":{"demo@tools":{}}}',
    ) as ScopeConfig;
    const expectedBytes = `{
  "future": {
    "kept": true
  },
  "pluginConfigs": {
    "other@/marketplaces/tools": {
      "options": {
        "mode": "other"
      }
    },
    "demo@/marketplaces/tools": {
      "options": {
        "dropped": "kept",
        "mode": "slow",
        "region": "eu",
        "count": 3,
        "loud": false
      },
      "future": [
        1
      ],
      "marketplace": "tools"
    },
    "future": "kept"
  },
  "plugins": {
    "demo@tools": {}
  },
  "schemaVersion": 1
}
`;

    // act
    await writePluginOptions(current, filePath, scopeRoot, DEMO, {
      set: new Map<string, string | number | boolean>([
        ["count", 3],
        ["mode", "slow"],
        ["loud", false],
      ]),
      remove: [],
    });
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });

  test("D-PO1-01: writes each level that the config lacks, with the marketplace before the options", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-options-new-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");

    // act
    await writePluginOptions({}, filePath, scopeRoot, DEMO, {
      set: new Map([["mode", "slow"]]),
      remove: [],
    });
    const written = JSON.stringify(JSON.parse(await readFile(filePath, "utf8")));

    // assert
    assert.strictEqual(
      written,
      '{"schemaVersion":1,"pluginConfigs":{"demo@/marketplaces/tools":' +
        '{"marketplace":"tools","options":{"mode":"slow"}}}}',
    );
  });

  test("D-PO1-01: writes the names __proto__ and constructor as own members at each level", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-options-proto-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = JSON.parse('{"pluginConfigs":{"__proto__":{"__proto__":1}}}') as ScopeConfig;
    const expectedBytes = `{
  "pluginConfigs": {
    "__proto__": {
      "__proto__": 1,
      "marketplace": "tools",
      "options": {
        "__proto__": "slow",
        "constructor": "fast"
      }
    }
  },
  "schemaVersion": 1
}
`;

    // act
    await writePluginOptions(
      current,
      filePath,
      scopeRoot,
      { ...DEMO, key: "__proto__" },
      {
        set: new Map([
          ["__proto__", "slow"],
          ["constructor", "fast"],
        ]),
        remove: [],
      },
    );
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });

  for (const { label, config, set, remove, expected } of [
    {
      label: "sets and removes keys in one write, and the others keep their places",
      config:
        '{"pluginConfigs":{"demo@/marketplaces/tools":{"options":{"token":"old","mode":"fast","size":2}}}}',
      set: new Map([["mode", "slow"]]),
      remove: ["token"],
      expected:
        '{"pluginConfigs":{"demo@/marketplaces/tools":{"options":{"mode":"slow","size":2},"marketplace":"tools"}},"schemaVersion":1}',
    },
    {
      label: "takes the empty options and the empty entry away, and keeps a malformed entry",
      config:
        '{"pluginConfigs":{"lib@/marketplaces/tools":"text","demo@/marketplaces/tools":{"options":{"token":"old"}}},"future":1}',
      set: new Map<string, string>(),
      remove: ["token"],
      expected: '{"pluginConfigs":{"lib@/marketplaces/tools":"text"},"future":1,"schemaVersion":1}',
    },
    {
      label: "keeps an entry with another member, without its empty options",
      config:
        '{"pluginConfigs":{"demo@/marketplaces/tools":{"options":{"token":"old"},"future":[1]}}}',
      set: new Map<string, string>(),
      remove: ["token"],
      expected: '{"pluginConfigs":{"demo@/marketplaces/tools":{"future":[1]}},"schemaVersion":1}',
    },
    {
      label: "takes the marketplace away with the last option, and keeps another member",
      config:
        '{"pluginConfigs":{"demo@/marketplaces/tools":' +
        '{"marketplace":"tools","options":{"token":"old"},"future":[1]}}}',
      set: new Map<string, string>(),
      remove: ["token"],
      expected: '{"pluginConfigs":{"demo@/marketplaces/tools":{"future":[1]}},"schemaVersion":1}',
    },
    {
      label: "takes an entry with nothing but the marketplace and the options away",
      config:
        '{"pluginConfigs":{"demo@/marketplaces/tools":' +
        '{"marketplace":"tools","options":{"token":"old"}}},"plugins":{}}',
      set: new Map<string, string>(),
      remove: ["token"],
      expected: '{"plugins":{},"schemaVersion":1}',
    },
    {
      label: "corrects the marketplace of an entry in its place",
      config:
        '{"pluginConfigs":{"demo@/marketplaces/tools":' +
        '{"marketplace":"older","options":{"mode":"fast"}}}}',
      set: new Map([["mode", "slow"]]),
      remove: [],
      expected:
        '{"pluginConfigs":{"demo@/marketplaces/tools":' +
        '{"marketplace":"tools","options":{"mode":"slow"}}},"schemaVersion":1}',
    },
    {
      label: "leaves an entry under the two names alone",
      config: '{"pluginConfigs":{"demo@tools":{"options":{"mode":"fast"}}}}',
      set: new Map([["mode", "slow"]]),
      remove: ["token"],
      expected:
        '{"pluginConfigs":{"demo@tools":{"options":{"mode":"fast"}},' +
        '"demo@/marketplaces/tools":{"marketplace":"tools","options":{"mode":"slow"}}},' +
        '"schemaVersion":1}',
    },
    {
      label: "takes pluginConfigs away with its last entry",
      config:
        '{"pluginConfigs":{"demo@/marketplaces/tools":{"options":{"token":"old"}}},"plugins":{}}',
      set: new Map<string, string>(),
      remove: ["token"],
      expected: '{"plugins":{},"schemaVersion":1}',
    },
    {
      label: "changes nothing for a key that is not there",
      config:
        '{"pluginConfigs":{"demo@/marketplaces/tools":{"options":{"mode":"fast"},"marketplace":"tools"}},"schemaVersion":1}',
      set: new Map<string, string>(),
      remove: ["token", "constructor"],
      expected:
        '{"pluginConfigs":{"demo@/marketplaces/tools":{"options":{"mode":"fast"},"marketplace":"tools"}},"schemaVersion":1}',
    },
  ]) {
    test(`D-PO4-02: ${label}`, async (t) => {
      // arrange
      const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-options-remove-"));
      t.after(() => rm(scopeRoot, { recursive: true, force: true }));
      const filePath = path.join(scopeRoot, "claude-plugins.json");
      const current = JSON.parse(config) as ScopeConfig;

      // act
      await writePluginOptions(current, filePath, scopeRoot, DEMO, { set, remove });
      const written = JSON.stringify(JSON.parse(await readFile(filePath, "utf8")));

      // assert
      assert.strictEqual(written, expected);
      assert.deepStrictEqual(current, JSON.parse(config));
    });
  }

  test("D-PO-06: a second save of the same values gives the same bytes", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-options-twice-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const change = { set: new Map([["mode", "slow"]]), remove: ["token"] };
    const current = JSON.parse(
      '{"pluginConfigs":{"demo@/marketplaces/tools":{"options":{"token":"old"}}}}',
    ) as ScopeConfig;

    // act
    await writePluginOptions(current, filePath, scopeRoot, DEMO, change);
    const first = await readFile(filePath, "utf8");
    await writePluginOptions(JSON.parse(first) as ScopeConfig, filePath, scopeRoot, DEMO, change);
    const second = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(second, first);
  });

  for (const { level, config, message } of [
    {
      level: "a list of plugin entries",
      config: '{"pluginConfigs":["marked-value"]}',
      message: '"pluginConfigs" in claude-plugins.json is not an object',
    },
    {
      level: "null in place of the plugin entries",
      config: '{"pluginConfigs":null}',
      message: '"pluginConfigs" in claude-plugins.json is not an object',
    },
    {
      level: "a text in place of the plugin's entry",
      config: '{"pluginConfigs":{"demo@/marketplaces/tools":"marked-value"}}',
      message: 'the entry of demo@tools in "pluginConfigs" in claude-plugins.json is not an object',
    },
    {
      level: "a list in place of the plugin's options",
      config: '{"pluginConfigs":{"demo@/marketplaces/tools":{"options":["marked-value"]}}}',
      message: '"options" of demo@tools in claude-plugins.json is not an object',
    },
  ]) {
    test(`D-PO1-09: refuses ${level}, repeats no value, and writes nothing`, async (t) => {
      // arrange
      const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-options-bad-"));
      t.after(() => rm(scopeRoot, { recursive: true, force: true }));
      const filePath = path.join(scopeRoot, "claude-plugins.json");
      const current = JSON.parse(config) as ScopeConfig;

      // act
      const attempt = writePluginOptions(current, filePath, scopeRoot, DEMO, {
        set: new Map([["mode", "slow"]]),
        remove: ["token"],
      });

      // assert
      await assert.rejects(attempt, new TypeError(message));
      assert.deepStrictEqual(await readdir(scopeRoot), []);
    });
  }
});

describe("deleteMarketplaceConfigEntryWithCascade", () => {
  test("writes empty maps when both persisted maps are absent", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-empty-cascade-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = { schemaVersion: 1 } satisfies ScopeConfig;
    const expectedBytes = `{
  "schemaVersion": 1,
  "marketplaces": {},
  "plugins": {}
}
`;

    // act
    await deleteMarketplaceConfigEntryWithCascade(current, filePath, scopeRoot, "tools");
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });

  test("deletes a marketplace when the plugin map is absent", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-no-plugins-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = {
      schemaVersion: 1,
      marketplaces: {
        tools: { source: "acme/tools" },
        adjacent: { source: "acme/adjacent", autoupdate: true },
      },
    } satisfies ScopeConfig;
    const expectedBytes = `{
  "schemaVersion": 1,
  "marketplaces": {
    "adjacent": {
      "source": "acme/adjacent",
      "autoupdate": true
    }
  },
  "plugins": {}
}
`;

    // act
    await deleteMarketplaceConfigEntryWithCascade(current, filePath, scopeRoot, "tools");
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });

  test("cascades every matching flat key and preserves adjacent names", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-cascade-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = {
      schemaVersion: 1,
      allowedHttpHookUrls: [],
      httpHookAllowedEnvVars: ["KEY"],
      marketplaces: {
        tools: { source: "acme/tools" },
        other: { source: "acme/other" },
      },
      plugins: {
        "reviewer@tools": { enabled: true },
        "formatter@tools": { enabled: false },
        "reviewer@my-tools": { enabled: true },
        "reviewer@tool": { enabled: false },
        "reviewer@other": { enabled: true },
      },
    } satisfies ScopeConfig;
    const expectedBytes = `{
  "schemaVersion": 1,
  "allowedHttpHookUrls": [],
  "httpHookAllowedEnvVars": [
    "KEY"
  ],
  "marketplaces": {
    "other": {
      "source": "acme/other"
    }
  },
  "plugins": {
    "reviewer@my-tools": {
      "enabled": true
    },
    "reviewer@tool": {
      "enabled": false
    },
    "reviewer@other": {
      "enabled": true
    }
  }
}
`;

    // act
    await deleteMarketplaceConfigEntryWithCascade(current, filePath, scopeRoot, "tools");
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });

  test("retains JSON-derived prototype-named keys in exact order during a cascade", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-prototype-cascade-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = JSON.parse(`{
      "schemaVersion": 1,
      "marketplaces": {
        "__proto__": { "source": "acme/prototype" },
        "tools": { "source": "acme/tools" },
        "constructor": { "source": "acme/constructor" },
        "toString": { "source": "acme/to-string" }
      },
      "plugins": {
        "__proto__": { "enabled": true },
        "reviewer@tools": { "enabled": true },
        "constructor": { "enabled": false },
        "toString": { "enabled": true }
      }
    }`) as ScopeConfig;
    const expectedMarketplaceKeys = ["__proto__", "constructor", "toString"];
    const expectedPluginKeys = ["__proto__", "constructor", "toString"];
    const expectedBytes = `{
  "schemaVersion": 1,
  "marketplaces": {
    "__proto__": {
      "source": "acme/prototype"
    },
    "constructor": {
      "source": "acme/constructor"
    },
    "toString": {
      "source": "acme/to-string"
    }
  },
  "plugins": {
    "__proto__": {
      "enabled": true
    },
    "constructor": {
      "enabled": false
    },
    "toString": {
      "enabled": true
    }
  }
}
`;

    // act
    await deleteMarketplaceConfigEntryWithCascade(current, filePath, scopeRoot, "tools");
    const configBytes = await readFile(filePath, "utf8");
    const stored = JSON.parse(configBytes) as ScopeConfig;

    // assert
    assert.strictEqual(configBytes, expectedBytes);
    assert.deepStrictEqual(Object.keys(stored.marketplaces ?? {}), expectedMarketplaceKeys);
    assert.deepStrictEqual(Object.keys(stored.plugins ?? {}), expectedPluginKeys);
  });
});

describe("writePluginConfigEntry", () => {
  test("patches one flat plugin key and preserves unrelated entries", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-plugin-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const currentLiteral = {
      schemaVersion: 1,
      marketplaces: { tools: { source: "acme/tools" } },
      plugins: {
        "reviewer@tools": { enabled: true, futurePlugin: "retained" },
        "formatter@tools": { enabled: false },
      },
    } as const;
    const current: ScopeConfig = currentLiteral;
    const patch = { enabled: false } as const;
    const expectedBytes = `{
  "schemaVersion": 1,
  "marketplaces": {
    "tools": {
      "source": "acme/tools"
    }
  },
  "plugins": {
    "reviewer@tools": {
      "enabled": false,
      "futurePlugin": "retained"
    },
    "formatter@tools": {
      "enabled": false
    }
  }
}
`;

    // act
    await writePluginConfigEntry(current, filePath, scopeRoot, "reviewer", "tools", patch);
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });

  test("creates an absent flat plugin key without removing marketplaces", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-new-plugin-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = {
      schemaVersion: 1,
      allowedHttpHookUrls: [],
      httpHookAllowedEnvVars: [],
      marketplaces: { tools: { source: "acme/tools" } },
    } satisfies ScopeConfig;
    const patch = { enabled: true } as const;
    const expectedBytes = `{
  "schemaVersion": 1,
  "allowedHttpHookUrls": [],
  "httpHookAllowedEnvVars": [],
  "marketplaces": {
    "tools": {
      "source": "acme/tools"
    }
  },
  "plugins": {
    "reviewer@tools": {
      "enabled": true
    }
  }
}
`;

    // act
    await writePluginConfigEntry(current, filePath, scopeRoot, "reviewer", "tools", patch);
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });
});

describe("deletePluginConfigEntry", () => {
  test("deletes exactly one flat plugin key", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-delete-plugin-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = {
      schemaVersion: 1,
      marketplaces: { tools: { source: "acme/tools" } },
      plugins: {
        "reviewer@tools": { enabled: true },
        "formatter@tools": { enabled: false },
        "reviewer@other": { enabled: true },
      },
    } satisfies ScopeConfig;
    const expectedBytes = `{
  "schemaVersion": 1,
  "marketplaces": {
    "tools": {
      "source": "acme/tools"
    }
  },
  "plugins": {
    "formatter@tools": {
      "enabled": false
    },
    "reviewer@other": {
      "enabled": true
    }
  }
}
`;

    // act
    await deletePluginConfigEntry(current, filePath, scopeRoot, "reviewer", "tools");
    const configBytes = await readFile(filePath, "utf8");

    // assert
    assert.strictEqual(configBytes, expectedBytes);
  });
});

describe("deletePluginConfigEntries", () => {
  test("deletes the listed plugin keys in one write and keeps every other member", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-delete-plugins-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.local.json");
    const current = JSON.parse(
      '{"schemaVersion":1,"plugins":{"a@mp":{"enabled":false},"b@mp":{"future":true},' +
        '"c@mp":{"enabled":false},"d@mp":{}},"future":1,' +
        '"allowedHttpHookUrls":["*"],"httpHookAllowedEnvVars":[]}',
    ) as ScopeConfig;
    const expectedText = `{
  "schemaVersion": 1,
  "plugins": {
    "b@mp": {
      "future": true
    },
    "d@mp": {}
  },
  "future": 1,
  "allowedHttpHookUrls": [
    "*"
  ],
  "httpHookAllowedEnvVars": []
}
`;

    // act
    const written = await deletePluginConfigEntries(current, filePath, scopeRoot, ["a@mp", "c@mp"]);

    // assert
    assert.deepStrictEqual(
      { written: written.toString("utf8"), file: await readFile(filePath, "utf8") },
      { written: expectedText, file: expectedText },
    );
  });
});

describe("writeBatchedConfigEntries", () => {
  test("contains one awaited saveConfig call after both patch loops", async () => {
    // arrange
    const sourceText = await readFile(CONFIG_WRITE_BACK_SOURCE_PATH, "utf8");
    const sourceFile = ts.createSourceFile(
      CONFIG_WRITE_BACK_SOURCE_PATH,
      sourceText,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    );

    // act
    const batchFunction = sourceFile.statements.find(
      (statement): statement is ts.FunctionDeclaration =>
        ts.isFunctionDeclaration(statement) && statement.name?.text === "writeBatchedConfigEntries",
    );
    const patchLoopEnds: number[] = [];
    const saveCallFacts: Array<{
      readonly awaited: boolean;
      readonly loopDepth: number;
      readonly position: number;
    }> = [];
    const visit = (node: ts.Node, loopDepth: number): void => {
      const isLoop = ts.isForOfStatement(node);
      const childLoopDepth = loopDepth + (isLoop ? 1 : 0);
      if (isLoop) {
        patchLoopEnds.push(node.end);
      }

      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "saveConfig"
      ) {
        saveCallFacts.push({
          awaited: ts.isAwaitExpression(node.parent),
          loopDepth: childLoopDepth,
          position: node.getStart(sourceFile),
        });
      }

      ts.forEachChild(node, (child) => {
        visit(child, childLoopDepth);
      });
    };

    if (batchFunction?.body !== undefined) {
      visit(batchFunction.body, 0);
    }

    // assert
    assert.ok(batchFunction?.body !== undefined, "writeBatchedConfigEntries must exist");
    assert.strictEqual(patchLoopEnds.length, 2, "both patch collections must use one loop each");
    assert.deepStrictEqual(
      saveCallFacts.map(({ awaited, loopDepth }) => ({ awaited, loopDepth })),
      [{ awaited: true, loopDepth: 0 }],
    );
    assert.ok(
      saveCallFacts[0]!.position > Math.max(...patchLoopEnds),
      "the single saveConfig call must follow both patch loops",
    );
  });

  test("applies a marketplace-only batch and performs one complete write", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-market-batch-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const currentLiteral = {
      schemaVersion: 1,
      marketplaces: {
        tools: { source: "acme/tools", autoupdate: false, futureMarketplace: 7 },
        adjacent: { source: "acme/adjacent" },
      },
      plugins: { "reviewer@tools": { enabled: true } },
    } as const;
    const current: ScopeConfig = currentLiteral;
    const batch: BatchedConfigPatch = {
      marketplaces: { tools: { autoupdate: true } },
    };
    const expectedBytes = `{
  "schemaVersion": 1,
  "marketplaces": {
    "tools": {
      "source": "acme/tools",
      "autoupdate": true,
      "futureMarketplace": 7
    },
    "adjacent": {
      "source": "acme/adjacent"
    }
  },
  "plugins": {
    "reviewer@tools": {
      "enabled": true
    }
  }
}
`;

    // act
    await writeBatchedConfigEntries(current, filePath, scopeRoot, batch);
    const configBytes = await readFile(filePath, "utf8");
    const storedFiles = await readdir(scopeRoot);

    // assert
    assert.strictEqual(configBytes, expectedBytes);
    assert.deepStrictEqual(storedFiles, ["claude-plugins.json"]);
  });

  test("applies a plugin-only batch and performs one complete write", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-plugin-batch-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const currentLiteral = {
      schemaVersion: 1,
      marketplaces: { tools: { source: "acme/tools" } },
      plugins: {
        "reviewer@tools": { enabled: true, futurePlugin: "retained" },
        "formatter@tools": { enabled: false },
      },
    } as const;
    const current: ScopeConfig = currentLiteral;
    const batch: BatchedConfigPatch = {
      plugins: { "reviewer@tools": { enabled: false } },
    };
    const expectedBytes = `{
  "schemaVersion": 1,
  "marketplaces": {
    "tools": {
      "source": "acme/tools"
    }
  },
  "plugins": {
    "reviewer@tools": {
      "enabled": false,
      "futurePlugin": "retained"
    },
    "formatter@tools": {
      "enabled": false
    }
  }
}
`;

    // act
    await writeBatchedConfigEntries(current, filePath, scopeRoot, batch);
    const configBytes = await readFile(filePath, "utf8");
    const storedFiles = await readdir(scopeRoot);

    // assert
    assert.strictEqual(configBytes, expectedBytes);
    assert.deepStrictEqual(storedFiles, ["claude-plugins.json"]);
  });

  test("creates absent marketplace and plugin entries in one complete write", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-new-batch-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = {
      schemaVersion: 1,
      allowedHttpHookUrls: ["https://example.invalid/?key=*"],
      httpHookAllowedEnvVars: ["Z", "A"],
      marketplaces: { adjacent: { source: "acme/adjacent" } },
      plugins: { "formatter@adjacent": { enabled: false } },
    } satisfies ScopeConfig;
    const batch: BatchedConfigPatch = {
      marketplaces: { tools: { source: "acme/tools", autoupdate: true } },
      plugins: { "reviewer@tools": { enabled: true } },
    };
    const expectedBytes = `{
  "schemaVersion": 1,
  "allowedHttpHookUrls": [
    "https://example.invalid/?key=*"
  ],
  "httpHookAllowedEnvVars": [
    "Z",
    "A"
  ],
  "marketplaces": {
    "adjacent": {
      "source": "acme/adjacent"
    },
    "tools": {
      "source": "acme/tools",
      "autoupdate": true
    }
  },
  "plugins": {
    "formatter@adjacent": {
      "enabled": false
    },
    "reviewer@tools": {
      "enabled": true
    }
  }
}
`;

    // act
    await writeBatchedConfigEntries(current, filePath, scopeRoot, batch);
    const configBytes = await readFile(filePath, "utf8");
    const storedFiles = await readdir(scopeRoot);

    // assert
    assert.strictEqual(configBytes, expectedBytes);
    assert.deepStrictEqual(storedFiles, ["claude-plugins.json"]);
  });

  test("writes JSON-derived prototype-named batch entries in exact own-key order", async (t) => {
    // arrange
    const scopeRoot = await mkdtemp(path.join(os.tmpdir(), "config-write-back-prototype-batch-"));
    t.after(() => rm(scopeRoot, { recursive: true, force: true }));
    const filePath = path.join(scopeRoot, "claude-plugins.json");
    const current = JSON.parse('{ "schemaVersion": 1 }') as ScopeConfig;
    const batch = JSON.parse(`{
      "marketplaces": {
        "__proto__": { "source": "acme/prototype", "autoupdate": true },
        "constructor": { "source": "acme/constructor" },
        "toString": { "source": "acme/to-string" }
      },
      "plugins": {
        "__proto__": { "enabled": true },
        "constructor": { "enabled": false },
        "toString": { "enabled": true }
      }
    }`) as BatchedConfigPatch;
    const expectedMarketplaceKeys = ["__proto__", "constructor", "toString"];
    const expectedPluginKeys = ["__proto__", "constructor", "toString"];
    const expectedBytes = `{
  "schemaVersion": 1,
  "marketplaces": {
    "__proto__": {
      "source": "acme/prototype",
      "autoupdate": true
    },
    "constructor": {
      "source": "acme/constructor"
    },
    "toString": {
      "source": "acme/to-string"
    }
  },
  "plugins": {
    "__proto__": {
      "enabled": true
    },
    "constructor": {
      "enabled": false
    },
    "toString": {
      "enabled": true
    }
  }
}
`;

    // act
    await writeBatchedConfigEntries(current, filePath, scopeRoot, batch);
    const configBytes = await readFile(filePath, "utf8");
    const stored = JSON.parse(configBytes) as ScopeConfig;

    // assert
    assert.strictEqual(configBytes, expectedBytes);
    assert.deepStrictEqual(Object.keys(stored.marketplaces ?? {}), expectedMarketplaceKeys);
    assert.deepStrictEqual(Object.keys(stored.plugins ?? {}), expectedPluginKeys);
  });
});

test("key changes preserve order and the first declaration of an absent destination", () => {
  // arrange
  const entry = { enabled: true, extra: 42 };
  const plugins = { first: entry, a: {}, untouched: {}, middle: entry, b: {}, last: entry };
  const changes = [
    { from: "a", to: "one" },
    { from: "first", to: "one" },
    { from: "middle", to: "two" },
    { from: "b", to: "last" },
    { from: "last", to: "three" },
  ];

  // act
  const result = withPluginKeyChanges({ plugins }, changes);

  // assert
  assert.deepEqual(Object.entries(result.plugins ?? {}), [
    ["one", entry],
    ["untouched", {}],
    ["two", entry],
    ["three", entry],
  ]);
  assert.deepEqual(Object.keys(plugins), ["first", "a", "untouched", "middle", "b", "last"]);
  assert.deepEqual(withPluginKeyChanges({}, changes), { plugins: {} });
});

test("a rename refuses a config outside its scope", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(os.tmpdir(), "rename-config-"));
  t.after(() => rm(root, { recursive: true, force: true }));

  // act & assert
  await assert.rejects(
    renamePluginConfigEntries({}, path.join(root, "outside"), path.join(root, "inside"), []),
    { name: "PathContainmentError" },
  );
  assert.deepEqual(await readdir(root), []);
});

test("one save moves a key and drops another", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(os.tmpdir(), "rename-write-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = path.join(root, "claude-plugins.json");

  // act
  await renamePluginConfigEntries({ plugins: { old: { enabled: false }, gone: {} } }, file, root, [
    { from: "old", to: "next" },
    { from: "gone" },
  ]);

  // assert
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), {
    schemaVersion: 1,
    plugins: { next: { enabled: false } },
  });
});
