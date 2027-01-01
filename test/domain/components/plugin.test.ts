import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  entryFault,
  manifestFault,
  parseChannels,
  PLUGIN_ENTRY_SCHEMA,
  PLUGIN_ENTRY_VALIDATOR,
  type PluginEntry,
} from "../../../extensions/pi-claude-marketplace/domain/components/plugin.ts";

void ({ name: "plugin", source: "./plugin" } satisfies PluginEntry);
void ({
  name: "plugin",
  source: { type: "github", repo: "owner/repository" },
  defaultEnabled: false,
  mcpServers: "./plugin.mcp.json",
} satisfies PluginEntry);
// @ts-expect-error A plugin entry requires its name.
void ({ source: "./plugin" } satisfies PluginEntry);
// @ts-expect-error A plugin entry requires its source declaration.
void ({ name: "plugin" } satisfies PluginEntry);
// @ts-expect-error The enablement declaration is boolean when present.
void ({ name: "plugin", source: "./plugin", defaultEnabled: "false" } satisfies PluginEntry);
// @ts-expect-error MCP servers are a file reference, a server map, or an array of both.
void ({ name: "plugin", source: "./plugin", mcpServers: 42 } satisfies PluginEntry);

describe("PLUGIN_ENTRY_SCHEMA", () => {
  test("describes the complete plugin entry object", () => {
    // arrange
    const expectedSchema = {
      type: "object",
      required: ["name", "source"],
      properties: {
        name: { type: "string" },
        source: {},
        strict: { type: "boolean" },
        headers: { type: "object", patternProperties: { "^.*$": { type: "string" } } },
        headersHelper: { type: "string" },
        description: { type: "string" },
        version: { type: "string" },
        defaultEnabled: { type: "boolean" },
        displayName: {},
        skills: {},
        commands: {},
        agents: {},
        hooks: {},
        lspServers: {},
        monitors: {},
        themes: {},
        outputStyles: {},
        channels: {},
        userConfig: {},
        bin: {},
        settings: {},
        workflows: {},
        mcpServers: {
          anyOf: [
            { type: "string" },
            {
              anyOf: [
                {
                  type: "object",
                  patternProperties: { "^.*$": {} },
                },
                {
                  type: "array",
                  items: {
                    anyOf: [
                      { type: "string" },
                      {
                        type: "object",
                        patternProperties: { "^.*$": {} },
                      },
                    ],
                  },
                },
              ],
            },
          ],
        },
        dependencies: {},
      },
    };

    // act
    const schema = PLUGIN_ENTRY_SCHEMA;

    // assert
    assert.deepStrictEqual(schema, expectedSchema);
  });
});

describe("PLUGIN_ENTRY_VALIDATOR", () => {
  for (const { entryShape, pluginEntry } of [
    {
      entryShape: "the required name and source",
      pluginEntry: { name: "plugin", source: "./plugin" },
    },
    {
      entryShape: "an opaque object source",
      pluginEntry: {
        name: "plugin",
        source: { type: "github", repo: "owner/repository" },
      },
    },
    {
      entryShape: "opaque component payloads",
      pluginEntry: {
        name: "plugin",
        source: "./plugin",
        skills: ["./skills"],
        commands: "./commands",
        agents: { directory: "./agents" },
        hooks: { PreToolUse: [] },
        lspServers: ["typescript"],
        monitors: null,
        themes: ["dark"],
        outputStyles: { concise: true },
        channels: 2,
        userConfig: false,
        bin: ["plugin"],
        settings: { feature: true },
        workflows: ["./workflows"],
      },
    },
    {
      entryShape: "metadata, dependencies, and an unknown vendor field",
      pluginEntry: {
        name: "plugin",
        source: "./plugin",
        description: "Description",
        version: "1.2.3",
        defaultEnabled: false,
        dependencies: { other: "1.0.0" },
        vendorField: { enabled: true },
      },
    },
    {
      entryShape: "an inline MCP server map",
      pluginEntry: {
        name: "plugin",
        source: "./plugin",
        mcpServers: { local: { command: "node" } },
      },
    },
    {
      entryShape: "an MCP file reference",
      pluginEntry: {
        name: "plugin",
        source: "./plugin",
        mcpServers: "./plugin.mcp.json",
      },
    },
    {
      entryShape: "an array of MCP file references and server maps",
      pluginEntry: {
        name: "plugin",
        source: "./plugin",
        mcpServers: ["./plugin.mcp.json", { local: { command: "node" } }],
      },
    },
    {
      entryShape: "a display name",
      pluginEntry: {
        name: "plugin",
        source: "./plugin",
        displayName: "Plugin",
      },
    },
    {
      entryShape: "display names that are not text",
      pluginEntry: {
        name: "plugin",
        source: "./plugin",
        displayName: 1,
      },
    },
    {
      entryShape: "enabled-by-default declarations",
      pluginEntry: {
        name: "plugin",
        source: "./plugin",
        defaultEnabled: true,
      },
    },
  ]) {
    test(`accepts ${entryShape}`, () => {
      // arrange
      const acceptedPluginEntry = pluginEntry;

      // act
      const isValid = PLUGIN_ENTRY_VALIDATOR.Check(acceptedPluginEntry);

      // assert
      assert.strictEqual(isValid, true);
    });
  }

  for (const { missingField, pluginEntry } of [
    { missingField: "name", pluginEntry: { source: "./plugin" } },
    { missingField: "source", pluginEntry: { name: "plugin" } },
  ]) {
    test(`rejects an entry without its ${missingField}`, () => {
      // arrange
      const incompletePluginEntry = pluginEntry;

      // act
      const isValid = PLUGIN_ENTRY_VALIDATOR.Check(incompletePluginEntry);

      // assert
      assert.strictEqual(isValid, false);
    });
  }

  for (const pluginEntry of [null, [], undefined, "plugin", 42, true]) {
    test(`rejects the non-record value ${JSON.stringify(pluginEntry)}`, () => {
      // arrange
      const nonRecordPluginEntry = pluginEntry;

      // act
      const isValid = PLUGIN_ENTRY_VALIDATOR.Check(nonRecordPluginEntry);

      // assert
      assert.strictEqual(isValid, false);
    });
  }

  for (const pluginEntry of [
    { name: 1, source: "./plugin" },
    { name: "plugin", source: "./plugin", description: 1 },
    { name: "plugin", source: "./plugin", version: 1 },
    { name: "plugin", source: "./plugin", defaultEnabled: "false" },
    { name: "plugin", source: "./plugin", defaultEnabled: null },
  ]) {
    test(`rejects ${JSON.stringify(pluginEntry)}`, () => {
      // arrange
      const invalidPluginEntry = pluginEntry;

      // act
      const isValid = PLUGIN_ENTRY_VALIDATOR.Check(invalidPluginEntry);

      // assert
      assert.strictEqual(isValid, false);
    });
  }

  for (const mcpServers of [null, [1], 1, true]) {
    test(`rejects the MCP declaration ${JSON.stringify(mcpServers)}`, () => {
      // arrange
      const pluginEntry = { name: "plugin", source: "./plugin", mcpServers };

      // act
      const isValid = PLUGIN_ENTRY_VALIDATOR.Check(pluginEntry);

      // assert
      assert.strictEqual(isValid, false);
    });
  }
});

/** One kind of field: values that pass, values that are refused, and the text of the rule. */
interface FieldCase {
  readonly fields: readonly string[];
  readonly passes: readonly unknown[];
  readonly refused: readonly unknown[];
  readonly rule: string;
}

const OPTION = { type: "string", title: "Greeting", description: "What to say" };

const FIELD_CASES: readonly FieldCase[] = [
  {
    fields: ["strict", "defaultEnabled"],
    passes: [true, false],
    refused: ["yes", 0, null],
    rule: "must be boolean",
  },
  {
    fields: [
      "description",
      "version",
      "displayName",
      "category",
      "license",
      "repository",
      "$schema",

      "headersHelper",
    ],
    passes: ["", "text"],
    refused: [5, ["text"], null],
    rule: "must be string",
  },
  {
    fields: ["types"],
    passes: ["./a.d.ts"],
    refused: [5, ["text"], null],
    rule: "must be string",
  },
  {
    fields: ["tags", "keywords"],
    passes: [[], ["text"]],
    refused: ["text", ["text", 5], {}, null],
    rule: "must be an array of strings",
  },
  {
    fields: ["homepage"],
    passes: ["https://example.com/a", "mailto:ada@example.com"],
    refused: ["", "example.com", 5, null],
    rule: "must be a URL",
  },
  {
    fields: ["author"],
    passes: [{ name: "Ada" }, { name: "Ada", email: "a", url: "b", more: 5 }],
    refused: ["Ada", {}, { name: "" }, { name: 5 }, null],
    rule: "must be an object with a name",
  },
  {
    fields: ["settings", "experimental.syntaxHighlighting"],
    passes: [{}, { more: 5 }],
    refused: ["text", [], null],
    rule: "must be object",
  },
  {
    fields: ["headers"],
    passes: [{}, { "x-a": "text" }],
    refused: ["text", { "x-a": 5 }, [], null],
    rule: "must be an object of strings",
  },
  {
    fields: ["userConfig"],
    passes: [{}, { greeting: OPTION }],
    refused: ["text", { greeting: 5 }, { greeting: { type: "string" } }, null],
    rule: "Invalid input",
  },
  {
    fields: ["commands"],
    passes: ["./a", ["./a"], [], {}, { a: { source: "./a.md" } }],
    refused: [5, [5], { a: 5 }, null],
    rule: "Invalid input",
  },
  {
    fields: [
      "skills",
      "outputStyles",
      "workflows",
      "themes",
      "experimental.themes",
      "experimental.outputStyles",
      "experimental.evals",
    ],
    passes: ["./a", ["./a"], []],
    refused: [5, [5], {}, null],
    rule: "Invalid input",
  },
  {
    fields: ["agents"],
    passes: ["./a.md", ["./a.md"], []],
    refused: [5, [5], {}, null],
    rule: "Invalid input",
  },
  {
    fields: ["monitors", "experimental.monitors"],
    passes: ["./a.json", ["./a.json", {}], []],
    refused: [5, [5], {}, null],
    rule: "Invalid input",
  },
  {
    fields: ["hooks", "mcpServers", "lspServers"],
    passes: ["./a.json", {}, ["./a.json", {}], []],
    refused: [5, [5], null],
    rule: "Invalid input",
  },
  {
    fields: ["channels"],
    passes: [[], [{ server: "chat" }]],
    refused: [
      "text",
      {},
      [5],
      [{}],
      [{ server: 5 }],
      null,
      [{ server: "chat", extra: true }],
      [{ server: "chat", displayName: 5 }],
      [{ server: "chat", userConfig: null }],
    ],
    rule: "Invalid input",
  },
];

/** The fields of a manifest that holds `value` at `field`, where a dot names a field of a field. */
function fieldsWith(field: string, value: unknown): Record<string, unknown> {
  const [outer = field, inner] = field.split(".");
  return { [outer]: inner === undefined ? value : { [inner]: value } };
}

function checkPaths(check: typeof entryFault): void {
  const pathFields = [
    ["skills", ""],
    ["commands", ""],
    ["agents", ".md"],
    ["workflows", ""],
    ["outputStyles", ""],
    ["themes", ""],
    ["hooks", ".json"],
    ["mcpServers", ".json"],
    ["lspServers", ".json"],
    ["monitors", ".json"],
    ["types", ".d.ts"],
    ["experimental.themes", ""],
    ["experimental.outputStyles", ""],
    ["experimental.monitors", ".json"],
  ] as const;
  for (const [field, ending] of pathFields) {
    for (const path of ["b", "../b", "/etc/b", "~/b", " ./b", "", "secret\n\x1b[31m"]) {
      test(`${field} refuses ${JSON.stringify(path)} without repeating it`, () => {
        // act
        const fault = check({ source: "./p", ...fieldsWith(field, path) });

        // assert
        assert.strictEqual(fault, `${field}: must start with "./"`);
      });
    }

    for (const path of [`./b${ending}`, `./../b${ending}`, `./a\nb${ending}`]) {
      test(`${field} accepts ${JSON.stringify(path)}`, () => {
        // act
        const fault = check({ source: "./p", ...fieldsWith(field, path) });

        // assert
        assert.strictEqual(fault, undefined);
      });
    }
  }

  for (const [field, ending] of pathFields.filter(([, suffix]) => suffix !== "")) {
    for (const path of ["./x.ts", `./a${ending.toUpperCase()}`, `./a${ending}/b`]) {
      test(`${field} requires ${ending} at the end of ${path}`, () => {
        // act
        const fault = check({ source: "./p", ...fieldsWith(field, path) });

        // assert
        assert.strictEqual(fault, `${field}: must end with "${ending}"`);
      });
    }
  }

  for (const [fields, expected] of [
    [{ mcpServers: "./x.MCPB" }, 'mcpServers: must end with ".json"'],
    [{ mcpServers: "./x.dxt " }, 'mcpServers: must end with ".json"'],
    [{ skills: "." }, undefined],
    [{ skills: ["./a", "."] }, undefined],
    [{ skills: ["./a", "b"] }, 'skills: must start with "./"'],
    [{ commands: "." }, 'commands: must start with "./"'],
    [{ commands: { a: { source: "b" } } }, 'commands: must start with "./"'],
    [{ commands: { a: { content: "text" } } }, undefined],
    [{ mcpServers: "./x.mcpb" }, undefined],
    [{ mcpServers: "https://example.com/x.mcpb" }, undefined],
    [{ mcpServers: " https://example.com/x.dxt " }, undefined],
    [{ mcpServers: "x.mcpb" }, 'mcpServers: must start with "./"'],
    [{ mcpServers: "https://example.com/x.zip" }, 'mcpServers: must start with "./"'],
    [{ mcpServers: ["./a.json", { local: { command: "node" } }] }, undefined],
    [{ experimental: { evals: "b" } }, undefined],
    [{ skills: "b", experimental: { themes: 5 } }, "experimental.themes: Invalid input"],
  ] as const) {
    test(`checks paths in ${JSON.stringify(fields)}`, () => {
      // act
      const fault = check({ source: "./p", ...fields });

      // assert
      assert.strictEqual(fault, expected);
    });
  }
}

describe("entryFault", () => {
  test("refuses a helper outside a non-strict archive entry", () => {
    // arrange
    const entry = {
      source: { source: "archive", url: "https://example.org" },
      headersHelper: "token",
    };

    // act
    const fault = entryFault(entry);

    // assert
    assert.strictEqual(fault, "headersHelper: requires strict false and a valid command");
  });
  test("accepts every Claude Code event beside a hook file", () => {
    // arrange
    const events = {
      SessionStart: [],
      Setup: [],
      UserPromptSubmit: [],
      UserPromptExpansion: [],
      PreSkillShellCommand: [],
      PreToolUse: [],
      PermissionRequest: [],
      PermissionDenied: [],
      PostToolUse: [],
      PostToolUseFailure: [],
      PostToolBatch: [],
      Notification: [],
      MessageDisplay: [],
      SubagentStart: [],
      SubagentStop: [],
      TaskCreated: [],
      TaskCompleted: [],
      Stop: [],
      StopFailure: [],
      Interrupt: [],
      TeammateIdle: [],
      InstructionsLoaded: [],
      ConfigChange: [],
      CwdChanged: [],
      DirectoryAdded: [],
      FileChanged: [],
      WorktreeCreate: [],
      WorktreeRemove: [],
      PreCompact: [],
      PostCompact: [],
      PreModelSwitch: [],
      PostModelSwitch: [],
      Elicitation: [],
      ElicitationResult: [],
      SessionEnd: [],
    };

    // act
    const fault = entryFault({ source: "./p", hooks: ["./hooks.json", events] });

    // assert
    assert.strictEqual(fault, undefined);
  });

  const unknownEvent = "hooks: unknown event name";
  const wrapper = 'hooks: must map event names to lists, with no "hooks" wrapper';
  for (const [hooks, expected] of [
    [{ stop: [] }, unknownEvent],
    [{ constructor: [] }, unknownEvent],
    [{ Stop: [], description: "a" }, unknownEvent],
    [{ modules: [] }, unknownEvent],
    [{ hooks: { Stop: [] } }, wrapper],
    [{ Stop: [], hooks: {} }, wrapper],
    [[{ Stop: [] }, { "secret\n\x1b[31m": [] }], unknownEvent],
  ] as const) {
    test(`refuses only the catalog entry for ${JSON.stringify(hooks)}`, () => {
      // act
      const entry = entryFault({ source: "./p", hooks });
      const manifest = manifestFault({ hooks });

      // assert
      assert.deepStrictEqual({ entry, manifest }, { entry: expected, manifest: undefined });
    });
  }

  test("reports a path fault before an unknown event", () => {
    // act
    const fault = entryFault({ source: "./p", hooks: [{ unknown: [] }, "wrong"] });

    // assert
    assert.strictEqual(fault, 'hooks: must start with "./"');
  });

  checkPaths(entryFault);

  for (const { fields, passes, refused, rule } of FIELD_CASES) {
    for (const field of fields) {
      test(`${field}: every right value passes`, () => {
        // act
        const faults = passes.map((value) =>
          entryFault({ name: "p", source: "./p", ...fieldsWith(field, value) }),
        );

        // assert
        assert.deepStrictEqual(
          faults,
          passes.map(() => undefined),
        );
      });

      test(`${field}: every wrong value says "${rule}"`, () => {
        // act
        const faults = refused.map((value) =>
          entryFault({ name: "p", source: "./p", ...fieldsWith(field, value) }),
        );

        // assert
        assert.deepStrictEqual(
          faults,
          refused.map(() => `${field}: ${rule}`),
        );
      });
    }
  }

  const otherCases: readonly { label: string; entry: object; fault: string | undefined }[] = [
    { label: "an entry without a source", entry: {}, fault: "source: Invalid input" },
    { label: "a source that is null", entry: { source: null }, fault: "source: Invalid input" },
    { label: "a source that is a list", entry: { source: [] }, fault: "source: Invalid input" },
    { label: "an unknown source object", entry: { source: { source: "x" } }, fault: undefined },
    {
      label: "an author whose email is no text",
      entry: { source: "./p", author: { name: "Ada", email: 5 } },
      fault: "author.email: must be string",
    },
    {
      label: "an author whose url is no text",
      entry: { source: "./p", author: { name: "Ada", url: null } },
      fault: "author.url: must be string",
    },
    {
      label: "dependencies that are no list",
      entry: { source: "./p", dependencies: "lib" },
      fault: "dependencies: expected an array",
    },
    {
      label: "a dependency that is a number",
      entry: { source: "./p", dependencies: ["lib", 5] },
      fault: "dependencies.1: Invalid input",
    },
    {
      label: "wrong values in the fields that refuse nothing",
      entry: {
        source: "./p",
        engines: 5,
        optionalDependencies: 5,
        metadata: 5,
        experimental: 5,
        network: 5,
        binaries: 5,
        bin: 5,
        relevance: 5,
        icon: 5,
        supportUrl: 5,
        capabilities: 5,
        subagentStatusLine: 5,
        evals: 5,
        syntaxHighlighting: 5,
        Strict: 5,
        "my-own-key": 5,
      },
      fault: undefined,
    },
    {
      label: "several wrong fields, of which it names the first of its own order",
      entry: { source: "./p", dependencies: 5, skills: 5, version: 5, strict: 5 },
      fault: "strict: must be boolean",
    },
  ];
  for (const { label, entry, fault } of otherCases) {
    test(`answers ${label}`, () => {
      // act & assert
      assert.strictEqual(entryFault({ name: "p", ...entry }), fault);
    });
  }
});

/** The fields that refuse an entry and that a plugin.json may hold with any value. */
const ENTRY_ONLY_FIELDS: ReadonlySet<string> = new Set([
  "strict",
  "description",
  "displayName",
  "category",
  "license",
  "repository",
  "$schema",
  "headersHelper",
  "headers",
  "tags",
  "keywords",
  "homepage",
  "author",
]);

describe("manifestFault", () => {
  checkPaths(manifestFault);

  for (const { fields, passes, refused, rule } of FIELD_CASES) {
    for (const field of fields) {
      const answer = ENTRY_ONLY_FIELDS.has(field) ? undefined : `${field}: ${rule}`;

      test(`${field}: every right value passes`, () => {
        // act
        const faults = passes.map((value) =>
          manifestFault({ name: "p", ...fieldsWith(field, value) }),
        );

        // assert
        assert.deepStrictEqual(
          faults,
          passes.map(() => undefined),
        );
      });

      test(`${field}: every wrong value ${answer === undefined ? "is ignored" : `says "${rule}"`}`, () => {
        // act
        const faults = refused.map((value) =>
          manifestFault({ name: "p", ...fieldsWith(field, value) }),
        );

        // assert
        assert.deepStrictEqual(
          faults,
          refused.map(() => answer),
        );
      });
    }
  }

  test("identifies an invalid dependency by its index", () => {
    // act
    const fault = manifestFault({ name: "p", dependencies: ["lib", 5] });

    // assert
    assert.strictEqual(fault, "dependencies.1: Invalid input");
  });
});

describe("parseChannels", () => {
  test("a channel uses the server name as its default label and keeps the option schema", () => {
    // arrange
    const option = { type: "string", title: "Token", description: "Bot token", sensitive: true };

    // act
    const channels = parseChannels([
      { server: "chat", userConfig: { secret: option } },
      { server: "build", displayName: "Build alerts" },
    ]);

    // assert
    assert.deepStrictEqual(channels, [
      { server: "chat", displayName: "chat", options: { secret: option } },
      { server: "build", displayName: "Build alerts", options: {} },
    ]);
  });
});
