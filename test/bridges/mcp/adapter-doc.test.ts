import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import stripJsonComments from "strip-json-comments";

import {
  ADAPTER_SERVER_KEYS,
  assertOwnedMarkersReadable,
  isFullDefinition,
  isOffSwitch,
  isOnSwitch,
  leavingCaFileServers,
  partitionServers,
  readMcpConfigDoc,
  restoredOverrideNames,
  storedChoicesFor,
  withMovedServerKeys,
  withoutMemoryServers,
  withPluginServersKeepingChoices,
  type McpConfigDoc,
  type McpServerKey,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts";
import { McpConfigFileError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";

async function createConfigFile(t: TestContext, text: string): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "mcp-adapter-doc-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, "mcp-adapter.json");
  await writeFile(filePath, text, "utf8");
  return filePath;
}

function adapterGrammar(text: string): unknown {
  const body = text.startsWith("﻿") ? text.slice(1) : text;
  return JSON.parse(stripJsonComments(body, { trailingCommas: true })) as unknown;
}

const ACME_MARKER = { plugin: "acme", marketplace: "catalog" };
const OTHER_MARKER = { plugin: "other", marketplace: "catalog" };

/** A config whose server maps are the document's `mcpServers` and `mcp-servers` objects. */
function configOf(doc: Record<string, unknown>): McpConfigDoc {
  const serverMaps = new Map<McpServerKey, Readonly<Record<string, unknown>>>();
  for (const key of ADAPTER_SERVER_KEYS) {
    const servers = doc[key];
    if (servers !== undefined) {
      serverMaps.set(key, servers as Readonly<Record<string, unknown>>);
    }
  }

  return {
    doc,
    serverKey: [...serverMaps.keys()][0] ?? "mcpServers",
    serverMaps,
    hadComments: false,
  };
}

describe("readMcpConfigDoc", () => {
  for (const { description, text, expectedConfig } of [
    {
      description: "a BOM, a line comment and trailing commas",
      text: '﻿// user config\n{"mcpServers":{"a":{"command":"x"},},}\n',
      expectedConfig: {
        doc: { mcpServers: { a: { command: "x" } } },
        serverKey: "mcpServers",
        serverMaps: new Map([["mcpServers", { a: { command: "x" } }]]),
        hadComments: true,
      },
    },
    {
      description: "a block comment",
      text: '{/* note */"settings":{"toolPrefix":"short"}}',
      expectedConfig: {
        doc: { settings: { toolPrefix: "short" } },
        serverKey: "mcpServers",
        serverMaps: new Map(),
        hadComments: true,
      },
    },
    {
      description: "trailing commas in an object and an array",
      text: '{"imports":["a","b",],"mcpServers":{},}',
      expectedConfig: {
        doc: { imports: ["a", "b"], mcpServers: {} },
        serverKey: "mcpServers",
        serverMaps: new Map([["mcpServers", {}]]),
        hadComments: false,
      },
    },
    {
      description: "a CRLF-terminated line comment",
      text: '{\r\n// note\r\n"mcp-servers":{"a":{"url":"https://a.test"}}\r\n}\r\n',
      expectedConfig: {
        doc: { "mcp-servers": { a: { url: "https://a.test" } } },
        serverKey: "mcp-servers",
        serverMaps: new Map([["mcp-servers", { a: { url: "https://a.test" } }]]),
        hadComments: true,
      },
    },
    {
      description: "comment tokens inside a string value",
      text: '{"mcpServers":{"a":{"url":"http://x/*y*/","args":["//z"]}}}',
      expectedConfig: {
        doc: { mcpServers: { a: { url: "http://x/*y*/", args: ["//z"] } } },
        serverKey: "mcpServers",
        serverMaps: new Map([["mcpServers", { a: { url: "http://x/*y*/", args: ["//z"] } }]]),
        hadComments: false,
      },
    },
    {
      description: "escaped quotes before a comment-like token",
      text: '{"settings":{"note":"say \\"hi\\" // not a comment"}}',
      expectedConfig: {
        doc: { settings: { note: 'say "hi" // not a comment' } },
        serverKey: "mcpServers",
        serverMaps: new Map(),
        hadComments: false,
      },
    },
    {
      description: "a comma followed by a comment before the closing brace",
      text: '{"mcpServers":{"a":{"command":"x"}, // last\n}}',
      expectedConfig: {
        doc: { mcpServers: { a: { command: "x" } } },
        serverKey: "mcpServers",
        serverMaps: new Map([["mcpServers", { a: { command: "x" } }]]),
        hadComments: true,
      },
    },
  ] as const) {
    test(`AFILE-02: reads ${description} with the adapter grammar`, async (t) => {
      // arrange
      const filePath = await createConfigFile(t, text);

      // act
      const config = await readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS);

      // assert
      assert.deepStrictEqual(config, expectedConfig);
      assert.deepStrictEqual(adapterGrammar(text), expectedConfig.doc);
    });
  }

  for (const { description, text, hadComments } of [
    { description: "an empty", text: "", hadComments: false },
    { description: "a whitespace-only", text: "  \n\t\r\n", hadComments: false },
    { description: "a BOM-only", text: "﻿", hadComments: false },
    { description: "a comment-only", text: "// only\n/* note */\n", hadComments: true },
  ]) {
    test(`AFILE-02: reads ${description} file as the empty document`, async (t) => {
      // arrange
      const filePath = await createConfigFile(t, text);

      // act
      const config = await readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS);

      // assert
      assert.deepStrictEqual(config, {
        doc: {},
        serverKey: "mcpServers",
        serverMaps: new Map(),
        hadComments,
      });
    });
  }

  for (const { description, text, defect } of [
    {
      description: "an unterminated block comment",
      text: '{"mcpServers":{}} /* open',
      defect: "invalid-jsonc",
    },
    { description: "a top-level array", text: "[]", defect: "top-level-not-object" },
    { description: "a top-level string", text: '"text"', defect: "top-level-not-object" },
    { description: "a top-level null", text: "null", defect: "top-level-not-object" },
    {
      description: "a non-object mcpServers",
      text: '{"mcpServers": []}',
      defect: "mcpServers-not-object",
    },
    {
      description: "a non-object mcp-servers",
      text: '{"mcp-servers": "x"}',
      defect: "mcp-servers-not-object",
    },
  ] as const) {
    test(`AFILE-02: refuses ${description}`, async (t) => {
      // arrange
      const filePath = await createConfigFile(t, text);

      // act & assert
      await assert.rejects(
        () => readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS),
        (error: unknown) => {
          assert.ok(error instanceof McpConfigFileError);
          assert.deepStrictEqual(
            { filePath: error.filePath, defect: error.defect, cause: error.cause },
            { filePath, defect, cause: undefined },
          );
          return true;
        },
      );
    });
  }

  test("AFILE-02: refuses invalid JSONC without quoting the file content", async (t) => {
    // arrange
    const filePath = await createConfigFile(t, '{"a": sk-secret-abc}');

    // act & assert
    await assert.rejects(
      () => readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS),
      (error: unknown) => {
        assert.ok(error instanceof McpConfigFileError);
        assert.deepStrictEqual(
          {
            message: error.message,
            filePath: error.filePath,
            defect: error.defect,
            cause: error.cause,
          },
          {
            message: `MCP config ${filePath} is not valid JSONC; it was left unchanged.`,
            filePath,
            defect: "invalid-jsonc",
            cause: undefined,
          },
        );
        assert.strictEqual(error.message.includes("sk-secret-abc"), false);
        return true;
      },
    );
  });

  for (const { description, text, serverKey, serverMaps } of [
    {
      description: "mcpServers when both keys are present",
      text: '{"mcp-servers":{"b":{"command":"b"}},"mcpServers":{"a":{"command":"a"}}}',
      serverKey: "mcpServers",
      serverMaps: new Map([
        ["mcpServers", { a: { command: "a" } }],
        ["mcp-servers", { b: { command: "b" } }],
      ]),
    },
    {
      description: "mcpServers when only mcpServers is present",
      text: '{"mcpServers":{"a":{"command":"a"}}}',
      serverKey: "mcpServers",
      serverMaps: new Map([["mcpServers", { a: { command: "a" } }]]),
    },
    {
      description: "mcp-servers when only mcp-servers is present",
      text: '{"mcp-servers":{"b":{"command":"b"}}}',
      serverKey: "mcp-servers",
      serverMaps: new Map([["mcp-servers", { b: { command: "b" } }]]),
    },
    {
      description: "mcpServers when neither key is present",
      text: '{"settings":{}}',
      serverKey: "mcpServers",
      serverMaps: new Map(),
    },
  ] as const) {
    test(`AFILE-03: selects ${description}`, async (t) => {
      // arrange
      const filePath = await createConfigFile(t, text);

      // act
      const config = await readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS);

      // assert
      assert.deepStrictEqual(
        { serverKey: config.serverKey, serverMaps: config.serverMaps },
        { serverKey, serverMaps },
      );
    });
  }

  test("checks only the server keys it is given", async (t) => {
    // arrange
    const filePath = await createConfigFile(t, '{"mcp-servers":"x"}');

    // act
    const config = await readMcpConfigDoc(filePath, ["mcpServers"]);

    // assert
    assert.deepStrictEqual(config, {
      doc: { "mcp-servers": "x" },
      serverKey: "mcpServers",
      serverMaps: new Map(),
      hadComments: false,
    });
  });

  test("reads a missing file as the empty document", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(tmpdir(), "mcp-adapter-doc-missing-"));
    t.after(() => rm(directory, { recursive: true, force: true }));

    // act
    const config = await readMcpConfigDoc(
      path.join(directory, "mcp-adapter.json"),
      ADAPTER_SERVER_KEYS,
    );

    // assert
    assert.deepStrictEqual(config, {
      doc: {},
      serverKey: "mcpServers",
      serverMaps: new Map(),
      hadComments: false,
    });
  });

  test("reads a file under a non-directory parent as the empty document", async (t) => {
    // arrange
    const parent = await createConfigFile(t, "{}");

    // act
    const config = await readMcpConfigDoc(
      path.join(parent, "mcp-adapter.json"),
      ADAPTER_SERVER_KEYS,
    );

    // assert
    assert.deepStrictEqual(config, {
      doc: {},
      serverKey: "mcpServers",
      serverMaps: new Map(),
      hadComments: false,
    });
  });

  test("propagates any other read failure unchanged", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(tmpdir(), "mcp-adapter-doc-dir-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const filePath = path.join(directory, "mcp-adapter.json");
    await mkdir(filePath);

    // act & assert
    await assert.rejects(
      () => readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        const filesystemError = error as NodeJS.ErrnoException;
        assert.deepStrictEqual(
          { code: filesystemError.code, syscall: filesystemError.syscall },
          { code: "EISDIR", syscall: "read" },
        );
        return true;
      },
    );
  });
});

describe("partitionServers", () => {
  test("collects owned entries from both keys and foreign entries from the selected key", () => {
    // arrange
    const config = {
      doc: {},
      serverKey: "mcpServers",
      serverMaps: new Map([
        [
          "mcpServers",
          {
            mine: { command: "mine" },
            shared: { command: "selected", _piClaudeMarketplace: ACME_MARKER },
            other: { command: "other", _piClaudeMarketplace: OTHER_MARKER },
          },
        ],
        [
          "mcp-servers",
          {
            legacy: { command: "legacy" },
            shared: { command: "stale", _piClaudeMarketplace: ACME_MARKER },
            old: { command: "old", _piClaudeMarketplace: ACME_MARKER },
          },
        ],
      ]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const partition = partitionServers(config, "acme", "catalog");

    // assert
    assert.deepStrictEqual(partition, {
      ours: {
        shared: { command: "selected", _piClaudeMarketplace: ACME_MARKER },
        old: { command: "old", _piClaudeMarketplace: ACME_MARKER },
      },
      overlays: {},
      theirs: {
        mine: { command: "mine" },
        other: { command: "other", _piClaudeMarketplace: OTHER_MARKER },
      },
      keptOverrides: {},
    });
    assert.deepStrictEqual(Object.keys(partition.ours), ["shared", "old"]);
  });

  test("keeps a server named __proto__ as an own entry on both sides", () => {
    // arrange
    const config = {
      doc: {},
      serverKey: "mcp-servers",
      serverMaps: new Map([
        [
          "mcpServers",
          JSON.parse(
            '{"__proto__":{"command":"owned","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}',
          ) as Record<string, unknown>,
        ],
        [
          "mcp-servers",
          JSON.parse('{"__proto__":{"command":"foreign"}}') as Record<string, unknown>,
        ],
      ]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const partition = partitionServers(config, "acme", "catalog");

    // assert
    assert.deepStrictEqual(partition, {
      ours: JSON.parse(
        '{"__proto__":{"command":"owned","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}',
      ) as unknown,
      overlays: {},
      theirs: JSON.parse('{"__proto__":{"command":"foreign"}}') as unknown,
      keptOverrides: {},
    });
  });

  test("returns empty maps for a config with no server key", () => {
    // arrange
    const config = {
      doc: { settings: {} },
      serverKey: "mcpServers",
      serverMaps: new Map(),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const partition = partitionServers(config, "acme", "catalog");

    // assert
    assert.deepStrictEqual(partition, { ours: {}, overlays: {}, theirs: {}, keptOverrides: {} });
  });

  test("AFILE-05: splits marker-less overrides from full definitions and foreign marked entries", () => {
    // arrange
    const config = {
      doc: {},
      serverKey: "mcpServers",
      serverMaps: new Map([
        [
          "mcpServers",
          {
            stub: { disabled: true },
            user: { url: "https://user.example" },
            otherStub: { disabled: true, _piClaudeMarketplace: OTHER_MARKER },
            scalar: 5,
          },
        ],
      ]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const partition = partitionServers(config, "acme", "catalog");

    // assert
    assert.deepStrictEqual(partition, {
      ours: {},
      overlays: { stub: { disabled: true } },
      theirs: {
        user: { url: "https://user.example" },
        otherStub: { disabled: true, _piClaudeMarketplace: OTHER_MARKER },
        scalar: 5,
      },
      keptOverrides: {},
    });
  });
});

describe("assertOwnedMarkersReadable", () => {
  test("D-PG9-03: refuses a file in which the plugin's entry under either server key holds a malformed marker member", () => {
    // arrange
    const config = configOf({
      mcpServers: { srv: { command: "plugin-command", _piClaudeMarketplace: ACME_MARKER } },
      "mcp-servers": {
        old: {
          command: "plugin-command",
          _piClaudeMarketplace: { ...ACME_MARKER, defaultFields: { lifecycle: ["eager"] } },
        },
      },
    });

    // act & assert
    assert.throws(
      () => {
        assertOwnedMarkersReadable(config, "/scope/mcp-adapter.json", "acme", "catalog");
      },
      (error: unknown) => {
        assert.ok(error instanceof McpConfigFileError);
        assert.deepStrictEqual(
          { filePath: error.filePath, defect: error.defect, marker: error.marker },
          {
            filePath: "/scope/mcp-adapter.json",
            defect: "marker-not-valid",
            marker: { server: "old", member: "defaultFields" },
          },
        );
        return true;
      },
    );
  });

  test("D-PG9-03: accepts a file in which only another plugin's entry holds a malformed marker member", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        srv: { command: "plugin-command", _piClaudeMarketplace: ACME_MARKER },
        other: {
          command: "other-command",
          _piClaudeMarketplace: { ...OTHER_MARKER, keptOverride: [] },
        },
      },
    });

    // act & assert
    assert.doesNotThrow(() => {
      assertOwnedMarkersReadable(config, "/scope/mcp-adapter.json", "acme", "catalog");
    });
  });
});

describe("isFullDefinition", () => {
  for (const { label, entry, isFull } of [
    { label: "a string command", entry: { command: "node" }, isFull: true },
    { label: "a string url", entry: { url: "https://mcp.example" }, isFull: true },
    { label: "a string socket", entry: { socket: "/run/mcp.sock" }, isFull: true },
    {
      label: "a non-string transport",
      entry: { command: ["node"], url: 1, socket: null },
      isFull: false,
    },
    { label: "an override with no transport", entry: { disabled: true }, isFull: false },
    { label: "an array", entry: [{ command: "node" }], isFull: false },
    { label: "null", entry: null, isFull: false },
    { label: "a primitive", entry: "node", isFull: false },
  ]) {
    test(`AFILE-05: reports ${label} as ${isFull ? "a full definition" : "no full definition"}`, () => {
      // arrange
      const expectedIsFull = isFull;

      // act
      const reportedIsFull = isFullDefinition(entry);

      // assert
      assert.strictEqual(reportedIsFull, expectedIsFull);
    });
  }

  test("AFILE-06: lists the override kept by the plugin's entries under the selected key only", () => {
    // arrange
    const kept = { disabled: true, env: { TOKEN: "stub-secret" } };
    const selected = {
      server: { command: "server", _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: kept } },
      plain: { command: "plain", _piClaudeMarketplace: ACME_MARKER },
      full: {
        command: "full",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { command: "user" } },
      },
      nested: {
        command: "nested",
        _piClaudeMarketplace: {
          ...ACME_MARKER,
          keptOverride: { disabled: true, _piClaudeMarketplace: OTHER_MARKER },
        },
      },
      listed: {
        command: "listed",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: [{ disabled: true }] },
      },
      foreign: {
        command: "foreign",
        _piClaudeMarketplace: { ...OTHER_MARKER, keptOverride: { disabled: true } },
      },
    };
    const legacy = {
      old: {
        command: "old",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { disabled: true } },
      },
    };
    const config = {
      doc: { mcpServers: selected, "mcp-servers": legacy },
      serverKey: "mcpServers",
      serverMaps: new Map<McpServerKey, Readonly<Record<string, unknown>>>([
        ["mcpServers", selected],
        ["mcp-servers", legacy],
      ]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const partition = partitionServers(config, "acme", "catalog");

    // assert
    assert.deepStrictEqual(partition.keptOverrides, {
      server: { disabled: true, env: { TOKEN: "stub-secret" } },
    });
  });
});

describe("withPluginServersKeepingChoices over a document with no choice store", () => {
  test("appends entries after the kept entries and keeps every top-level key in place", () => {
    // arrange
    const config = {
      doc: {
        settings: { toolPrefix: "short" },
        mcpServers: {
          old: { command: "old", _piClaudeMarketplace: ACME_MARKER },
          mine: { command: "mine" },
        },
        custom: 1,
      },
      serverKey: "mcpServers",
      serverMaps: new Map([
        [
          "mcpServers",
          {
            old: { command: "old", _piClaudeMarketplace: ACME_MARKER },
            mine: { command: "mine" },
          },
        ],
      ]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      second: { command: "second" },
      first: { command: "first" },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"settings":{"toolPrefix":"short"},"mcpServers":{"mine":{"command":"mine"},"second":{"command":"second"},"first":{"command":"first"}},"custom":1}',
    );
  });

  test("AFILE-03: writes under mcp-servers when only that key is present", () => {
    // arrange
    const config = {
      doc: { "mcp-servers": { mine: { command: "mine" } } },
      serverKey: "mcp-servers",
      serverMaps: new Map([["mcp-servers", { mine: { command: "mine" } }]]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      server: { command: "server" },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"mcp-servers":{"mine":{"command":"mine"},"server":{"command":"server"}}}',
    );
  });

  test("AFILE-03: drops owned entries from the other key and writes under the selected key", () => {
    // arrange
    const legacy = {
      legacy: { command: "legacy" },
      server: { command: "stale", _piClaudeMarketplace: ACME_MARKER },
    };
    const config = {
      doc: { "mcp-servers": legacy, mcpServers: { mine: { command: "mine" } } },
      serverKey: "mcpServers",
      serverMaps: new Map<McpServerKey, Readonly<Record<string, unknown>>>([
        ["mcpServers", { mine: { command: "mine" } }],
        ["mcp-servers", legacy],
      ]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      server: { command: "server" },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"mcp-servers":{"legacy":{"command":"legacy"}},"mcpServers":{"mine":{"command":"mine"},"server":{"command":"server"}}}',
    );
  });

  test("adds no server map when the key is absent and there is nothing to write", () => {
    // arrange
    const config = {
      doc: { settings: {} },
      serverKey: "mcpServers",
      serverMaps: new Map(),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(JSON.stringify(next), '{"settings":{}}');
  });

  test("adds the selected key last when it is absent and entries are staged", () => {
    // arrange
    const config = {
      doc: { settings: {} },
      serverKey: "mcpServers",
      serverMaps: new Map(),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      server: { command: "server" },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"settings":{},"mcpServers":{"server":{"command":"server"}}}',
    );
  });

  test("AFILE-05: replaces an overlay under a staged name and appends the entry after the kept entries", () => {
    // arrange
    const servers = {
      server: { disabled: true },
      mine: { command: "mine" },
    };
    const config = {
      doc: { mcpServers: servers },
      serverKey: "mcpServers",
      serverMaps: new Map([["mcpServers", servers]]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      server: { command: "server" },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"mcpServers":{"mine":{"command":"mine"},"server":{"command":"server"}}}',
    );
  });

  test("keeps an overlay under a staged name in the key the adapter does not load", () => {
    // arrange
    const legacy = { server: { disabled: true } };
    const config = {
      doc: { mcpServers: {}, "mcp-servers": legacy },
      serverKey: "mcpServers",
      serverMaps: new Map<McpServerKey, Readonly<Record<string, unknown>>>([
        ["mcpServers", {}],
        ["mcp-servers", legacy],
      ]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      server: { command: "server" },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"mcpServers":{"server":{"command":"server"}},"mcp-servers":{"server":{"disabled":true}}}',
    );
  });

  test("writes a staged server named __proto__ as an own entry", () => {
    // arrange
    const config = {
      doc: {},
      serverKey: "mcpServers",
      serverMaps: new Map(),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(
      config,
      "acme",
      "catalog",
      JSON.parse('{"__proto__":{"command":"server"}}') as Record<string, unknown>,
    );

    // assert
    assert.strictEqual(JSON.stringify(next), '{"mcpServers":{"__proto__":{"command":"server"}}}');
  });
  test("AFILE-01: an unstage writes each kept override back in its entry's position and removes the rest", () => {
    // arrange
    const servers = {
      first: { command: "first" },
      kept: {
        command: "kept",
        disabled: true,
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { disabled: true } },
      },
      plain: { command: "plain", _piClaudeMarketplace: ACME_MARKER },
      invalid: {
        command: "invalid",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { url: "https://user.example" } },
      },
      last: { command: "last" },
    };
    const config = {
      doc: { mcpServers: servers },
      serverKey: "mcpServers",
      serverMaps: new Map([["mcpServers", servers]]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"mcpServers":{"first":{"command":"first"},"kept":{"disabled":true},"last":{"command":"last"}}}',
    );
  });

  test("AFILE-06: a restage drops a restaged entry and writes back the override of each entry not restaged in its map", () => {
    // arrange
    const selected = {
      server: {
        command: "old-server",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { disabled: true } },
      },
      gone: {
        command: "gone",
        debug: true,
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { debug: true } },
      },
    };
    const legacy = {
      moved: {
        command: "moved",
        lifecycle: "eager",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { lifecycle: "eager" } },
      },
    };
    const config = {
      doc: { mcpServers: selected, "mcp-servers": legacy },
      serverKey: "mcpServers",
      serverMaps: new Map<McpServerKey, Readonly<Record<string, unknown>>>([
        ["mcpServers", selected],
        ["mcp-servers", legacy],
      ]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      server: { command: "server" },
      moved: { command: "moved-new" },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"mcpServers":{"gone":{"debug":true},"server":{"command":"server"},"moved":{"command":"moved-new"}},"mcp-servers":{"moved":{"lifecycle":"eager"}}}',
    );
  });

  test("WR-01: writes back the kept override of a server named __proto__ as an own entry", () => {
    // arrange
    const servers = JSON.parse(
      '{"__proto__":{"command":"owned","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","keptOverride":{"disabled":true}}}}',
    ) as Record<string, unknown>;
    const config = {
      doc: { mcpServers: servers },
      serverKey: "mcpServers",
      serverMaps: new Map([["mcpServers", servers]]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(JSON.stringify(next), '{"mcpServers":{"__proto__":{"disabled":true}}}');
  });

  test("AFILE-06: an unstage removes an entry whose kept override the user's later enable emptied", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        srv: {
          command: "srv",
          _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { disabled: true } },
        },
        mine: { command: "mine" },
      },
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.deepStrictEqual(next, { mcpServers: { mine: { command: "mine" } } });
  });

  test("AFILE-06: an unstage writes a kept empty stub back as an empty stub", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        srv: { command: "srv", _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: {} } },
      },
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.deepStrictEqual(next, { mcpServers: { srv: {} } });
  });

  test("AFILE-06: a written-back override takes each carried field from the live entry and keeps every other field", () => {
    // arrange
    const servers = {
      enabled: {
        command: "enabled",
        env: { CLAUDE_PLUGIN_ROOT: "/plugin/root" },
        disabled: false,
        _piClaudeMarketplace: {
          ...ACME_MARKER,
          keptOverride: { disabled: true, env: { TOKEN: "token-1" } },
        },
      },
      cleared: {
        command: "cleared",
        _piClaudeMarketplace: {
          ...ACME_MARKER,
          keptOverride: { disabled: true, headers: { Authorization: "Bearer user" } },
        },
      },
    };
    const config = {
      doc: { mcpServers: servers },
      serverKey: "mcpServers",
      serverMaps: new Map([["mcpServers", servers]]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"mcpServers":{"enabled":{"disabled":false,"env":{"TOKEN":"token-1"}},"cleared":{"headers":{"Authorization":"Bearer user"}}}}',
    );
  });

  test("ANAME-07: dropping an entry whose plugin set the timeout writes back the stub's own timeout", () => {
    // arrange
    const servers = {
      plugin_acme_srv_: {
        url: "https://acme.example/mcp",
        requestTimeoutMs: 60000,
        directTools: "search",
        toolPrefix: "mcp",
        disabled: true,
        _piClaudeMarketplace: {
          ...ACME_MARKER,
          pluginSetFields: ["requestTimeoutMs"],
          keptOverride: { requestTimeoutMs: 5000, disabled: true },
        },
      },
    };
    const config = {
      doc: { mcpServers: servers },
      serverKey: "mcpServers",
      serverMaps: new Map([["mcpServers", servers]]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"mcpServers":{"plugin_acme_srv_":{"requestTimeoutMs":5000,"disabled":true}}}',
    );
  });
});

describe("restoredOverrideNames", () => {
  test("AFILE-06: lists the plugin's entries that keep a restorable override, selected key first, once each", () => {
    // arrange
    const unselected = {
      first: {
        command: "first",
        disabled: true,
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { disabled: true } },
      },
      shared: {
        command: "shared-old",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { debug: true } },
      },
    };
    const selected = {
      shared: {
        command: "shared",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { env: { TOKEN: "token-1" } } },
      },
      invalid: {
        command: "invalid",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { url: "https://user.example" } },
      },
      plain: { command: "plain", _piClaudeMarketplace: ACME_MARKER },
      foreign: {
        command: "foreign",
        _piClaudeMarketplace: { ...OTHER_MARKER, keptOverride: { disabled: true } },
      },
      user: { disabled: true },
      last: {
        command: "last",
        lifecycle: "eager",
        _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { lifecycle: "eager" } },
      },
    };
    const config = {
      doc: { mcpServers: unselected, "mcp-servers": selected },
      serverKey: "mcp-servers",
      serverMaps: new Map<McpServerKey, Readonly<Record<string, unknown>>>([
        ["mcpServers", unselected],
        ["mcp-servers", selected],
      ]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const names = restoredOverrideNames(config, "acme", "catalog");

    // assert
    assert.deepStrictEqual(names, ["shared", "last", "first"]);
    assert.strictEqual(Object.isFrozen(names), true);
  });

  test("AFILE-06: leaves out an entry whose kept override the user's later enable emptied", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        srv: {
          command: "srv",
          _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { disabled: true } },
        },
        stub: { command: "stub", _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: {} } },
      },
    });

    // act
    const names = restoredOverrideNames(config, "acme", "catalog");

    // assert
    assert.deepStrictEqual(names, ["stub"]);
  });

  test("AFILE-06: lists nothing when no entry of the plugin keeps an override", () => {
    // arrange
    const servers = {
      plain: { command: "plain", _piClaudeMarketplace: ACME_MARKER },
      user: { disabled: true },
    };
    const config = {
      doc: { mcpServers: servers },
      serverKey: "mcpServers",
      serverMaps: new Map([["mcpServers", servers]]),
      hadComments: false,
    } satisfies McpConfigDoc;

    // act
    const names = restoredOverrideNames(config, "acme", "catalog");

    // assert
    assert.deepStrictEqual(names, []);
  });
});

describe("storedChoicesFor", () => {
  test("D-08-02: returns the fields of each asked key the store records for the plugin", () => {
    // arrange
    const config = configOf({
      _piClaudeMarketplace: {
        serverChoices: {
          mine: { plugin: "acme", marketplace: "catalog", fields: { disabled: true } },
          foreign: { plugin: "other", marketplace: "catalog", fields: { approveTools: true } },
          unasked: { plugin: "acme", marketplace: "catalog", fields: { trace: true } },
          scalar: "not-a-choice",
          unnamed: { plugin: 7, fields: { disabled: true } },
          fieldless: { plugin: "acme", marketplace: "catalog", fields: ["disabled"] },
          elsewhere: { plugin: "acme", marketplace: "community", fields: { approveTools: false } },
          unplaced: { plugin: "acme", fields: { lifecycle: "eager" } },
        },
      },
    });

    // act
    const stored = storedChoicesFor(config, "acme", "catalog", [
      "mine",
      "foreign",
      "elsewhere",
      "unplaced",
      "scalar",
      "unnamed",
      "fieldless",
      "missing",
      "toString",
    ]);

    // assert
    assert.deepStrictEqual(stored, { mine: { disabled: true } });
  });

  for (const { description, doc } of [
    { description: "no member", doc: { mcpServers: {} } },
    { description: "a member that is not an object", doc: { _piClaudeMarketplace: null } },
    {
      description: "a serverChoices value that is not an object",
      doc: { _piClaudeMarketplace: { serverChoices: [] } },
    },
  ]) {
    test(`D-08-02: returns nothing for a document with ${description}`, () => {
      // act
      const stored = storedChoicesFor(configOf(doc), "acme", "catalog", ["mine"]);

      // assert
      assert.deepStrictEqual(stored, {});
    });
  }
});

describe("withPluginServersKeepingChoices", () => {
  test("D-08-02: a leaving entry stores only its user carried fields outside the written-back override", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        srv: {
          command: "plugin-command",
          env: { STUB_TOKEN: "stub-secret" },
          headers: { Authorization: "stub-header" },
          requestTimeoutMs: 60000,
          approveTools: ["live"],
          disabled: true,
          openUi: true,
          _piClaudeMarketplace: {
            ...ACME_MARKER,
            pluginSetFields: ["requestTimeoutMs"],
            keptOverride: { approveTools: ["kept"], env: { STUB_TOKEN: "stub-secret" } },
          },
        },
        mine: { command: "mine" },
      },
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      JSON.stringify({
        mcpServers: {
          srv: { approveTools: ["live"], env: { STUB_TOKEN: "stub-secret" } },
          mine: { command: "mine" },
        },
        _piClaudeMarketplace: {
          serverChoices: {
            srv: {
              plugin: "acme",
              marketplace: "catalog",
              fields: { disabled: true, openUi: true },
            },
          },
        },
      }),
    );
  });

  test("D-PG9-14: a leaving entry stores its user carried fields but not its caFile", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        srv: {
          url: "https://acme.example/mcp",
          caFile: "/etc/pki/user/ca-bundle.pem",
          tasks: true,
          _piClaudeMarketplace: ACME_MARKER,
        },
      },
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      JSON.stringify({
        mcpServers: {},
        _piClaudeMarketplace: {
          serverChoices: {
            srv: { plugin: "acme", marketplace: "catalog", fields: { tasks: true } },
          },
        },
      }),
    );
  });

  test("D-PG9-14: only the plugin's leaving entries with a user caFile their written-back override lacks lose it", () => {
    // arrange
    const caFile = "/etc/pki/user/ca-bundle.pem";
    const config = configOf({
      mcpServers: {
        lost: { url: "https://acme.example/mcp", caFile, _piClaudeMarketplace: ACME_MARKER },
        restaged: { url: "https://acme.example/mcp", caFile, _piClaudeMarketplace: ACME_MARKER },
        stubbed: {
          url: "https://acme.example/mcp",
          caFile,
          _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { caFile } },
        },
        pluginSet: {
          url: "https://acme.example/mcp",
          caFile,
          _piClaudeMarketplace: { ...ACME_MARKER, pluginSetFields: ["caFile"] },
        },
        plain: { url: "https://acme.example/mcp", _piClaudeMarketplace: ACME_MARKER },
        theirs: {
          url: "https://acme.example/mcp",
          caFile,
          _piClaudeMarketplace: { plugin: "other", marketplace: "catalog" },
        },
      },
    });

    // act
    const lost = leavingCaFileServers(config, "acme", "catalog", { restaged: {} });

    // assert
    assert.deepStrictEqual(lost, ["lost"]);
  });

  test("D-08-02: a leaving entry with no user carried field writes no store", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        srv: {
          command: "plugin-command",
          requestTimeoutMs: 60000,
          _piClaudeMarketplace: { ...ACME_MARKER, pluginSetFields: ["requestTimeoutMs"] },
        },
      },
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.deepStrictEqual(next, { mcpServers: {} });
  });

  test("D-08-02: a restaged entry stores nothing and a dropped one stores its choice", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        kept: { command: "kept", disabled: true, _piClaudeMarketplace: ACME_MARKER },
        dropped: { command: "dropped", trace: true, _piClaudeMarketplace: ACME_MARKER },
      },
      "mcp-servers": {
        dropped: { command: "unread", debug: true, _piClaudeMarketplace: ACME_MARKER },
      },
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      kept: { command: "kept-v2" },
    });

    // assert
    assert.deepStrictEqual(next, {
      mcpServers: { kept: { command: "kept-v2" } },
      "mcp-servers": {},
      _piClaudeMarketplace: {
        serverChoices: {
          dropped: { plugin: "acme", marketplace: "catalog", fields: { trace: true } },
        },
      },
    });
  });

  test("D-08-02: a capture appends to an existing member in its position and replaces another plugin's entry in place", () => {
    // arrange
    const config = configOf({
      _piClaudeMarketplace: {
        note: "kept",
        serverChoices: {
          srv: { plugin: "other", marketplace: "catalog", fields: { approveTools: true } },
          foreign: { plugin: "other", marketplace: "catalog", fields: { disabled: true } },
        },
      },
      mcpServers: {
        srv: { command: "srv", disabled: false, _piClaudeMarketplace: ACME_MARKER },
        added: { command: "added", lifecycle: "eager", _piClaudeMarketplace: ACME_MARKER },
      },
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      JSON.stringify({
        _piClaudeMarketplace: {
          note: "kept",
          serverChoices: {
            srv: { plugin: "acme", marketplace: "catalog", fields: { disabled: false } },
            foreign: { plugin: "other", marketplace: "catalog", fields: { disabled: true } },
            added: { plugin: "acme", marketplace: "catalog", fields: { lifecycle: "eager" } },
          },
        },
        mcpServers: {},
      }),
    );
  });

  test("D-08-02: a capture under an existing member without serverChoices adds the map last", () => {
    // arrange
    const config = configOf({
      _piClaudeMarketplace: { note: "kept" },
      mcpServers: { srv: { command: "srv", trace: true, _piClaudeMarketplace: ACME_MARKER } },
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      JSON.stringify({
        _piClaudeMarketplace: {
          note: "kept",
          serverChoices: {
            srv: { plugin: "acme", marketplace: "catalog", fields: { trace: true } },
          },
        },
        mcpServers: {},
      }),
    );
  });

  test("WR-01: stores the choice of a server named __proto__ as an own entry", () => {
    // arrange
    const servers = JSON.parse(
      '{"__proto__":{"command":"x","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}',
    ) as Record<string, unknown>;
    const config = configOf({ mcpServers: servers });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      '{"mcpServers":{},"_piClaudeMarketplace":{"serverChoices":{"__proto__":{"plugin":"acme","marketplace":"catalog","fields":{"disabled":true}}}}}',
    );
  });

  test("D-08-02: staging a key consumes only the store entry the plugin of the same marketplace recorded", () => {
    // arrange
    const config = configOf({
      _piClaudeMarketplace: {
        serverChoices: {
          mine: { plugin: "acme", marketplace: "catalog", fields: { disabled: true } },
          foreign: { plugin: "other", marketplace: "catalog", fields: { approveTools: true } },
          elsewhere: { plugin: "acme", marketplace: "community", fields: { approveTools: false } },
          unplaced: { plugin: "acme", fields: { lifecycle: "eager" } },
          later: { plugin: "acme", marketplace: "catalog", fields: { trace: true } },
        },
        note: "kept",
      },
      mcpServers: {},
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      mine: { command: "mine" },
      foreign: { command: "foreign" },
      elsewhere: { command: "elsewhere" },
      unplaced: { command: "unplaced" },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(next),
      JSON.stringify({
        _piClaudeMarketplace: {
          serverChoices: {
            foreign: { plugin: "other", marketplace: "catalog", fields: { approveTools: true } },
            elsewhere: {
              plugin: "acme",
              marketplace: "community",
              fields: { approveTools: false },
            },
            unplaced: { plugin: "acme", fields: { lifecycle: "eager" } },
            later: { plugin: "acme", marketplace: "catalog", fields: { trace: true } },
          },
          note: "kept",
        },
        mcpServers: {
          mine: { command: "mine" },
          foreign: { command: "foreign" },
          elsewhere: { command: "elsewhere" },
          unplaced: { command: "unplaced" },
        },
      }),
    );
  });

  test("D-08-02: consuming the last choice removes serverChoices and an emptied member", () => {
    // arrange
    const config = configOf({
      _piClaudeMarketplace: {
        serverChoices: {
          mine: { plugin: "acme", marketplace: "catalog", fields: { disabled: true } },
        },
      },
      mcpServers: {},
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      mine: { command: "mine" },
    });

    // assert
    assert.deepStrictEqual(next, { mcpServers: { mine: { command: "mine" } } });
  });

  test("D-08-02: consuming the last choice keeps a member that holds another key", () => {
    // arrange
    const config = configOf({
      _piClaudeMarketplace: {
        note: "kept",
        serverChoices: {
          mine: { plugin: "acme", marketplace: "catalog", fields: { disabled: true } },
        },
      },
      mcpServers: {},
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      mine: { command: "mine" },
    });

    // assert
    assert.deepStrictEqual(next, {
      _piClaudeMarketplace: { note: "kept" },
      mcpServers: { mine: { command: "mine" } },
    });
  });

  test("D-08-02: a document with nothing captured or consumed keeps its member as it is", () => {
    // arrange
    const config = configOf({
      _piClaudeMarketplace: {
        serverChoices: {},
        foreign: { plugin: "other", marketplace: "catalog", fields: { disabled: true } },
      },
      mcpServers: { srv: { command: "srv", _piClaudeMarketplace: ACME_MARKER } },
    });

    // act
    const next = withPluginServersKeepingChoices(config, "acme", "catalog", {
      other: { command: "other" },
    });

    // assert
    assert.deepStrictEqual(next, {
      _piClaudeMarketplace: {
        serverChoices: {},
        foreign: { plugin: "other", marketplace: "catalog", fields: { disabled: true } },
      },
      mcpServers: { other: { command: "other" } },
    });
  });

  for (const { description, member } of [
    { description: "a member that is not an object", member: ["kept"] },
    {
      description: "a serverChoices value that is not an object",
      member: { serverChoices: "kept" },
    },
  ]) {
    test(`D-08-02: leaves ${description} unchanged and captures nothing`, () => {
      // arrange
      const config = configOf({
        _piClaudeMarketplace: member,
        mcpServers: { srv: { command: "srv", disabled: true, _piClaudeMarketplace: ACME_MARKER } },
      });

      // act
      const next = withPluginServersKeepingChoices(config, "acme", "catalog", {});

      // assert
      assert.deepStrictEqual(next, { _piClaudeMarketplace: member, mcpServers: {} });
    });
  }
});

describe("withMovedServerKeys", () => {
  const owner = ACME_MARKER;
  const move = {
    pluginName: "acme",
    marketplaceName: "catalog",
    moves: new Map([["old", "new"]]),
    definedElsewhere: () => false,
  };
  const own = { command: "run", disabled: true, approveTools: true, _piClaudeMarketplace: owner };
  const foreign = { command: "other", _piClaudeMarketplace: { ...owner, plugin: "other" } };

  for (const [label, doc] of [
    ["no old key", {}],
    ["another plugin's entry", { mcpServers: { old: foreign } }],
    ["a foreign destination", { mcpServers: { old: own, new: foreign } }],
    ["a malformed store", { _piClaudeMarketplace: { serverChoices: [] } }],
  ] as const) {
    test(`returns the original config for ${label}`, () => {
      // arrange
      const config = configOf(doc);

      // act & assert
      assert.strictEqual(withMovedServerKeys(config, move), config);
    });
  }

  test("moves an entry intact and leaves a stub for another source", () => {
    // arrange
    const stub = { disabled: true };
    const config = configOf({ mcpServers: { old: own }, "mcp-servers": { old: stub } });

    // act
    const moved = withMovedServerKeys(config, { ...move, definedElsewhere: () => true });

    // assert
    assert.deepStrictEqual(
      moved,
      configOf({ mcpServers: { new: own }, "mcp-servers": { old: stub } }),
    );
    assert.deepStrictEqual(
      config,
      configOf({ mcpServers: { old: own }, "mcp-servers": { old: stub } }),
    );
  });

  test("a destination wins each field and keeps its own transport", () => {
    // arrange
    const config = configOf({
      mcpServers: { old: own, new: { disabled: false } },
      "mcp-servers": { old: { debug: true, disabled: false }, new: own },
    });

    // act
    const moved = withMovedServerKeys(config, move);

    // assert
    assert.deepStrictEqual(
      moved,
      configOf({
        mcpServers: { new: { disabled: false, approveTools: true } },
        "mcp-servers": { new: { debug: true, ...own } },
      }),
    );
    assert.strictEqual(withMovedServerKeys(config, { ...move, moves: new Map() }), config);
  });

  test("a destination without a caFile keeps the old origin until the next stage", () => {
    // arrange
    const old = { url: "https://old.example", caFile: "old.pem", _piClaudeMarketplace: owner };
    const config = configOf({
      mcpServers: { old, new: { url: "https://other.example", _piClaudeMarketplace: owner } },
    });

    // act
    const moved = withMovedServerKeys(config, move);

    // assert
    assert.deepStrictEqual(moved, configOf({ mcpServers: { new: old } }));
  });

  test("an existing choice wins only for the same owner", () => {
    // arrange
    const choice = { ...owner, fields: { disabled: true } };
    const recent = { ...owner, fields: { debug: true } };
    const config = configOf({
      _piClaudeMarketplace: {
        serverChoices: {
          old: choice,
          new: recent,
          first: choice,
          last: { ...recent, marketplace: "other" },
        },
      },
    });

    // act
    const moved = withMovedServerKeys(config, {
      ...move,
      moves: new Map([
        ["old", "new"],
        ["first", "last"],
      ]),
    });

    // assert
    assert.deepStrictEqual(
      moved,
      configOf({ _piClaudeMarketplace: { serverChoices: { new: recent, last: choice } } }),
    );
  });

  test("a destination stub keeps the origin of the old caFile and its own fields", () => {
    // arrange
    const old = { url: "https://old.example", caFile: "old.pem", _piClaudeMarketplace: owner };
    const stub = { disabled: true };
    const config = configOf({ mcpServers: { old, new: stub } });

    // act
    const moved = withMovedServerKeys(config, move);

    // assert
    assert.deepStrictEqual(
      moved,
      configOf({
        mcpServers: {
          new: { ...old, ...stub, _piClaudeMarketplace: { ...owner, keptOverride: stub } },
        },
      }),
    );
  });
});

describe("isOffSwitch", () => {
  for (const { title, entry, expected } of [
    { title: "an entry with only disabled true", entry: { disabled: true }, expected: true },
    {
      title: "an entry with disabled true and another field",
      entry: { disabled: true, approveTools: ["echo"] },
      expected: true,
    },
    { title: "an entry that turns the server on", entry: { disabled: false }, expected: false },
    {
      title: "a disabled definition of a server",
      entry: { command: "srv", disabled: true },
      expected: false,
    },
    {
      title: "a disabled entry with a marker",
      entry: { disabled: true, _piClaudeMarketplace: ACME_MARKER },
      expected: false,
    },
    { title: "no entry", entry: undefined, expected: false },
  ]) {
    test(`D-PO5-03: answers ${String(expected)} for ${title}`, () => {
      // act
      const answer = isOffSwitch(entry);

      // assert
      assert.strictEqual(answer, expected);
    });
  }
});

describe("isOnSwitch", () => {
  for (const { title, entry, expected } of [
    { title: "an entry with only disabled false", entry: { disabled: false }, expected: true },
    {
      title: "an entry with disabled false and another field",
      entry: { disabled: false, approveTools: ["echo"] },
      expected: true,
    },
    { title: "an entry that turns the server off", entry: { disabled: true }, expected: false },
    { title: "an entry without disabled", entry: { approveTools: ["echo"] }, expected: false },
    {
      title: "a definition of a server",
      entry: { command: "srv", disabled: false },
      expected: false,
    },
    {
      title: "an entry with a marker",
      entry: { disabled: false, _piClaudeMarketplace: ACME_MARKER },
      expected: false,
    },
    { title: "no entry", entry: undefined, expected: false },
  ]) {
    test(`D-PO5-03: answers ${String(expected)} for ${title}`, () => {
      // act
      const answer = isOnSwitch(entry);

      // assert
      assert.strictEqual(answer, expected);
    });
  }
});

describe("withoutMemoryServers", () => {
  const SRV = new Set(["srv"]);
  const storeOf = (fields: Record<string, unknown>): Record<string, unknown> => ({
    serverChoices: { srv: { ...ACME_MARKER, fields } },
  });

  test("D-PO5-03: takes the plugin's entries under the keys out of both server maps and leaves the rest", () => {
    // arrange
    const owned = { command: "srv", _piClaudeMarketplace: ACME_MARKER };
    const kept = {
      other: { command: "other", _piClaudeMarketplace: ACME_MARKER },
      mine: { command: "mine" },
    };
    const legacy = { srv: owned, legacy: { command: "legacy" } };
    const config = configOf({
      settings: { toolPrefix: "short" },
      mcpServers: { srv: owned, ...kept },
      "mcp-servers": legacy,
    });

    // act
    const { config: next, dropped } = withoutMemoryServers(config, "acme", "catalog", SRV);

    // assert
    const doc = {
      settings: { toolPrefix: "short" },
      mcpServers: kept,
      "mcp-servers": { legacy: { command: "legacy" } },
    };
    assert.deepStrictEqual([next, dropped], [configOf(doc), new Map()]);
  });

  test("D-PO5-03: keeps every field of the user but its caFile in the store, also those of a kept override, and writes no override back", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        srv: {
          url: "https://acme.example/mcp",
          approveTools: ["live"],
          openUi: true,
          caFile: "/etc/pki/user/ca-bundle.pem",
          _piClaudeMarketplace: {
            ...ACME_MARKER,
            pluginSetFields: ["requestTimeoutMs"],
            keptOverride: {
              requestTimeoutMs: 5,
              env: { A: "b" },
              approveTools: ["live"],
              directTools: true,
            },
          },
        },
      },
    });

    // act
    const { config: next, dropped } = withoutMemoryServers(config, "acme", "catalog", SRV);

    // assert
    assert.deepStrictEqual(next.doc, {
      mcpServers: {},
      _piClaudeMarketplace: storeOf({ approveTools: ["live"], openUi: true }),
    });
    assert.deepStrictEqual(
      dropped,
      new Map([["srv", ["caFile", "requestTimeoutMs", "env", "directTools"]]]),
    );
  });

  for (const { title, withheld, remains } of [
    {
      title: "an entry without a marker that turns it off for a server that the user disabled",
      withheld: { disabled: true },
      remains: { srv: { disabled: true } },
    },
    { title: "nothing for a server that only its options hold back", withheld: {}, remains: {} },
  ]) {
    test(`D-PO5-03: leaves ${title}`, () => {
      // arrange
      const config = configOf({
        mcpServers: {
          srv: {
            command: "srv",
            disabled: true,
            _piClaudeMarketplace: { ...ACME_MARKER, withheld },
          },
        },
      });

      // act
      const { config: next } = withoutMemoryServers(config, "acme", "catalog", SRV);

      // assert
      assert.deepStrictEqual(next, configOf({ mcpServers: remains }));
    });
  }

  test("D-PO5-03: the off state goes into the file, the user's other fields into the store, and an entry of the older key moves to the selected one", () => {
    // arrange
    const config = configOf({
      mcpServers: { mine: { command: "mine" } },
      "mcp-servers": {
        srv: {
          command: "srv",
          disabled: true,
          approveTools: ["echo"],
          _piClaudeMarketplace: ACME_MARKER,
        },
      },
    });

    // act
    const { config: next, dropped } = withoutMemoryServers(config, "acme", "catalog", SRV);

    // assert
    const doc = {
      mcpServers: { mine: { command: "mine" }, srv: { disabled: true } },
      "mcp-servers": {},
      _piClaudeMarketplace: storeOf({ approveTools: ["echo"] }),
    };
    assert.deepStrictEqual([next, dropped], [configOf(doc), new Map()]);
  });

  for (const { title, doc, expected } of [
    {
      title: "leaves the store, which had nothing else for the server",
      doc: { _piClaudeMarketplace: storeOf({ disabled: true }) },
      expected: { mcpServers: { srv: { disabled: true } } },
    },
    {
      title: "leaves the store, which keeps the other fields",
      doc: { mcpServers: {}, _piClaudeMarketplace: storeOf({ disabled: true, tasks: true }) },
      expected: {
        mcpServers: { srv: { disabled: true } },
        _piClaudeMarketplace: storeOf({ tasks: true }),
      },
    },
    {
      title: "leaves the store when the user turned the server off in the file too",
      doc: {
        mcpServers: { srv: { disabled: true, requestTimeoutMs: 5 } },
        _piClaudeMarketplace: storeOf({ disabled: true }),
      },
      expected: { mcpServers: { srv: { disabled: true, requestTimeoutMs: 5 } } },
    },
    {
      title: "stays in the store while another entry of the user has the name",
      doc: {
        mcpServers: { srv: { requestTimeoutMs: 5 } },
        _piClaudeMarketplace: storeOf({ disabled: true }),
      },
      expected: {
        mcpServers: { srv: { requestTimeoutMs: 5 } },
        _piClaudeMarketplace: storeOf({ disabled: true }),
      },
    },
    {
      title: "of another plugin stays in the store",
      doc: {
        mcpServers: {},
        _piClaudeMarketplace: {
          serverChoices: { srv: { ...OTHER_MARKER, fields: { disabled: true } } },
        },
      },
      expected: {
        mcpServers: {},
        _piClaudeMarketplace: {
          serverChoices: { srv: { ...OTHER_MARKER, fields: { disabled: true } } },
        },
      },
    },
  ]) {
    test(`D-PO5-03 / D-08-02: an off state from before an uninstall ${title}`, () => {
      // arrange
      const config = configOf(doc);

      // act
      const { config: next, dropped } = withoutMemoryServers(config, "acme", "catalog", SRV);

      // assert
      assert.deepStrictEqual([next, dropped], [configOf(expected), new Map()]);
    });
  }

  test("D-PO5-03: a store that is no plain object does not keep the off state from the file", () => {
    // arrange
    const config = configOf({
      mcpServers: { srv: { command: "srv", disabled: true, _piClaudeMarketplace: ACME_MARKER } },
      _piClaudeMarketplace: "text",
    });

    // act
    const { config: next, dropped } = withoutMemoryServers(config, "acme", "catalog", SRV);

    // assert
    const doc = { mcpServers: { srv: { disabled: true } }, _piClaudeMarketplace: "text" };
    assert.deepStrictEqual([next, dropped], [configOf(doc), new Map()]);
  });

  for (const { title, entryFields, stored } of [
    {
      title: "stays when the entry has no field of the user",
      entryFields: {},
      stored: { tasks: true },
    },
    {
      title: "gives way when the entry has a field of the user",
      entryFields: { openUi: true },
      stored: { openUi: true },
    },
  ]) {
    test(`D-PO5-03: an older choice ${title}`, () => {
      // arrange
      const config = configOf({
        mcpServers: { srv: { command: "srv", ...entryFields, _piClaudeMarketplace: ACME_MARKER } },
        _piClaudeMarketplace: storeOf({ tasks: true }),
      });

      // act
      const { config: next } = withoutMemoryServers(config, "acme", "catalog", SRV);

      // assert
      assert.deepStrictEqual(next.doc, {
        mcpServers: {},
        _piClaudeMarketplace: storeOf(stored),
      });
    });
  }

  test("D-PO5-03: a store that is no plain object stays as it is, and every field of the user drops", () => {
    // arrange
    const config = configOf({
      mcpServers: {
        srv: {
          command: "srv",
          openUi: true,
          caFile: "/etc/pki/user/ca-bundle.pem",
          _piClaudeMarketplace: { ...ACME_MARKER, keptOverride: { directTools: true } },
        },
      },
      _piClaudeMarketplace: "text",
    });

    // act
    const { config: next, dropped } = withoutMemoryServers(config, "acme", "catalog", SRV);

    // assert
    assert.deepStrictEqual(next.doc, { mcpServers: {}, _piClaudeMarketplace: "text" });
    assert.deepStrictEqual(dropped, new Map([["srv", ["caFile", "directTools", "openUi"]]]));
  });

  for (const { title, entry } of [
    { title: "of another plugin", entry: { command: "srv", _piClaudeMarketplace: OTHER_MARKER } },
    {
      title: "of the same plugin from another marketplace",
      entry: { command: "srv", _piClaudeMarketplace: { plugin: "acme", marketplace: "elsewhere" } },
    },
    { title: "without a marker", entry: { disabled: true } },
  ]) {
    test(`D-PO5-03: an entry ${title} stays, and the document comes back as it is`, () => {
      // arrange
      const config = configOf({ mcpServers: { srv: entry } });

      // act
      const { config: next, dropped } = withoutMemoryServers(config, "acme", "catalog", SRV);

      // assert
      assert.strictEqual(next, config);
      assert.deepStrictEqual(dropped, new Map());
    });
  }
});
