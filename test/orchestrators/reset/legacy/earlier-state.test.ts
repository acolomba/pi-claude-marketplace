// Owner suite for orchestrators/reset/legacy/earlier-state.ts.
//
// RST-06 / D-NBC-05: each case writes one state.json as raw JSON text into a
// temporary directory of its own and reads it with reset's tolerant reader.

import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { classifyReadPassThrow } from "../../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";
import {
  configFromEarlierState,
  readEarlierState,
} from "../../../../extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts";
import {
  loadConfig,
  saveConfig,
} from "../../../../extensions/pi-claude-marketplace/persistence/config-io.ts";
import { STATE_SCHEMA_VERSION } from "../../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { redactAbsolutePaths } from "../../../../extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts";
import { CHMOD_DENIAL_HINT, chmodDeniesThisProcess } from "../../../chmod-denial.ts";

import type { EarlierStateView } from "../../../../extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts";
import type { ScopeConfig } from "../../../../extensions/pi-claude-marketplace/persistence/config-io.ts";

async function tempDirectory(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "earlier-state-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

async function stateFile(t: TestContext, text: string): Promise<string> {
  const stateJsonPath = path.join(await tempDirectory(t), "state.json");
  await writeFile(stateJsonPath, text);
  return stateJsonPath;
}

const REMEDY = "move state.json aside, then run /claude:plugin reset again with --keep-data";

function schemaRefusal(stateJsonPath: string, detail: string): string {
  return `state.json at ${stateJsonPath} failed schema validation: ${detail}; ${REMEDY}`;
}

// The 0.23.0 shape (schema version 3), with the members an earlier release
// kept beside the ones reset reads.
const SCHEMA_3_STATE = `{
  "schemaVersion": 3,
  "marketplaces": {
    "fixtures": {
      "name": "fixtures",
      "scope": "project",
      "source": { "kind": "path", "raw": "./fixtures-mp", "logical": "/work/fixtures-mp" },
      "plugins": {
        "demo": {
          "version": "1.0.0",
          "enabled": true,
          "provenance": "explicit",
          "resources": { "skills": ["demo-skill"], "workflows": ["fixtures-demo-hello"] }
        },
        "quiet": { "enabled": false, "provenance": "explicit", "resources": { "workflows": [] } },
        "helper": {
          "version": 2,
          "enabled": true,
          "provenance": "dependency",
          "resources": { "workflows": ["fixtures-demo-hello"] }
        },
        "held": {
          "version": "0.3.0",
          "enabled": false,
          "provenance": "explicit",
          "dependencyDisabled": true,
          "resources": { "workflows": ["fixtures-demo-bye"] }
        }
      }
    },
    "tools": {
      "source": "owner/tools",
      "plugins": {
        "lint": { "enabled": true, "provenance": "explicit", "resources": { "workflows": ["tools-lint-check"] } }
      }
    }
  }
}`;

function schema3View(): EarlierStateView {
  return {
    marketplaces: [
      {
        name: "fixtures",
        sourceText: "./fixtures-mp",
        plugins: [
          {
            name: "demo",
            enabled: true,
            provenance: "explicit",
            dependencyDisabled: false,
            workflows: ["fixtures-demo-hello"],
            version: "1.0.0",
          },
          {
            name: "quiet",
            enabled: false,
            provenance: "explicit",
            dependencyDisabled: false,
            workflows: [],
          },
          {
            name: "helper",
            enabled: true,
            provenance: "dependency",
            dependencyDisabled: false,
            workflows: ["fixtures-demo-hello"],
          },
          {
            name: "held",
            enabled: false,
            provenance: "explicit",
            dependencyDisabled: true,
            workflows: ["fixtures-demo-bye"],
            version: "0.3.0",
          },
        ],
      },
      {
        name: "tools",
        sourceText: "owner/tools",
        plugins: [
          {
            name: "lint",
            enabled: true,
            provenance: "explicit",
            dependencyDisabled: false,
            workflows: ["tools-lint-check"],
          },
        ],
      },
    ],
    workflowNames: ["fixtures-demo-hello", "tools-lint-check"],
  };
}

function schema3Config(): ScopeConfig {
  return {
    schemaVersion: 1,
    marketplaces: { fixtures: { source: "./fixtures-mp" }, tools: { source: "owner/tools" } },
    plugins: {
      "demo@fixtures": {},
      "quiet@fixtures": { enabled: false },
      "held@fixtures": {},
      "lint@tools": {},
    },
  };
}

describe("readEarlierState", () => {
  test("keeps optional dependencies the user removed out of the base config", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(
      t,
      '{"declinedOptionalDependencies":["helper@tools"],"marketplaces":{"tools":{"source":"./tools"}}}',
    );

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.deepStrictEqual(view?.declinedOptionalDependencies, ["helper@tools"]);
    assert.ok(view);
    assert.deepStrictEqual(configFromEarlierState(view, {}), {
      schemaVersion: 1,
      marketplaces: { tools: { source: "./tools" } },
      plugins: {},
    });
  });

  test("RST-06 / D-SI-02: reads the 0.23.0 shape in record order, with each workflow name of an enabled record once", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(t, SCHEMA_3_STATE);

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.deepStrictEqual(view, schema3View());
  });

  test("RST-06: reads schema version 1 records as enabled, explicit, and not held", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(
      t,
      `{
        "schemaVersion": 1,
        "marketplaces": {
          "old": {
            "source": { "kind": "path", "raw": "/srv/old", "logical": "/srv/old" },
            "autoupdate": true,
            "plugins": { "alpha": { "version": "0.1.0" }, "beta": {} }
          }
        }
      }`,
    );

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.deepStrictEqual(view, {
      marketplaces: [
        {
          name: "old",
          sourceText: "/srv/old",
          plugins: [
            {
              name: "alpha",
              enabled: true,
              provenance: "explicit",
              dependencyDisabled: false,
              workflows: [],
              version: "0.1.0",
            },
            {
              name: "beta",
              enabled: true,
              provenance: "explicit",
              dependencyDisabled: false,
              workflows: [],
            },
          ],
        },
      ],
      workflowNames: [],
    });
  });

  test("RST-06: reads the enabled flag of schema version 2 records as explicit", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(
      t,
      `{
        "schemaVersion": 2,
        "marketplaces": {
          "mid": {
            "source": { "kind": "github", "raw": "owner/mid" },
            "plugins": { "on": { "enabled": true }, "off": { "enabled": false } }
          }
        }
      }`,
    );

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.deepStrictEqual(view, {
      marketplaces: [
        {
          name: "mid",
          sourceText: "owner/mid",
          plugins: [
            {
              name: "on",
              enabled: true,
              provenance: "explicit",
              dependencyDisabled: false,
              workflows: [],
            },
            {
              name: "off",
              enabled: false,
              provenance: "explicit",
              dependencyDisabled: false,
              workflows: [],
            },
          ],
        },
      ],
      workflowNames: [],
    });
  });

  test("RST-06: reads a file with no schema version like schema version 1", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(
      t,
      `{ "marketplaces": { "first": { "source": "./first", "plugins": { "one": {} } } } }`,
    );

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.deepStrictEqual(view, {
      marketplaces: [
        {
          name: "first",
          sourceText: "./first",
          plugins: [
            {
              name: "one",
              enabled: true,
              provenance: "explicit",
              dependencyDisabled: false,
              workflows: [],
            },
          ],
        },
      ],
      workflowNames: [],
    });
  });

  test("RST-06: reads a missing state.json as undefined", async (t) => {
    // arrange
    const stateJsonPath = path.join(await tempDirectory(t), "state.json");

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.strictEqual(view, undefined);
  });

  test("RST-06: passes a read error other than a missing file through unchanged", async (t) => {
    // arrange
    const stateJsonPath = path.join(await tempDirectory(t), "state.json");
    await mkdir(stateJsonPath);

    // act & assert
    await assert.rejects(readEarlierState(stateJsonPath), { code: "EISDIR" });
  });

  test("RST-06: reads a document with no marketplaces member as no marketplaces", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(t, `{ "schemaVersion": 3 }`);

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.deepStrictEqual(view, { marketplaces: [], workflowNames: [] });
  });

  test("RST-06: reads absent plugins, resources, and workflows members as empty", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(
      t,
      `{
        "marketplaces": {
          "bare": { "source": "./bare" },
          "kept": { "source": "./kept", "plugins": { "plain": {}, "skills": { "resources": { "skills": [] } } } }
        }
      }`,
    );

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.deepStrictEqual(view, {
      marketplaces: [
        { name: "bare", sourceText: "./bare", plugins: [] },
        {
          name: "kept",
          sourceText: "./kept",
          plugins: [
            {
              name: "plain",
              enabled: true,
              provenance: "explicit",
              dependencyDisabled: false,
              workflows: [],
            },
            {
              name: "skills",
              enabled: true,
              provenance: "explicit",
              dependencyDisabled: false,
              workflows: [],
            },
          ],
        },
      ],
      workflowNames: [],
    });
  });

  test("SP-7: keeps a pre-hosted url source's raw text verbatim", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(
      t,
      `{ "schemaVersion": 3, "marketplaces": { "hosted": { "source": { "kind": "url", "raw": "https://example.com/catalog.json" } } } }`,
    );

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.deepStrictEqual(view, {
      marketplaces: [
        { name: "hosted", sourceText: "https://example.com/catalog.json", plugins: [] },
      ],
      workflowNames: [],
    });
  });

  test("D-08-07: reads Object.prototype names as own names and projects them", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(
      t,
      `{ "marketplaces": { "constructor": { "source": "./proto", "plugins": { "toString": {} } } } }`,
    );

    // act
    const view = await readEarlierState(stateJsonPath);
    const config = view === undefined ? undefined : configFromEarlierState(view, {});

    // assert
    assert.deepStrictEqual(config, {
      schemaVersion: 1,
      marketplaces: { constructor: { source: "./proto" } },
      plugins: { "toString@constructor": {} },
    });
  });

  const malformed: ReadonlyArray<{
    readonly title: string;
    readonly text: string;
    readonly detail: string;
  }> = [
    {
      title: "a decline list that is a string",
      text: '{"declinedOptionalDependencies":"lib@mp"}',
      detail: "declinedOptionalDependencies is not an array of strings",
    },
    {
      title: "a decline list with a number",
      text: '{"declinedOptionalDependencies":["lib@mp", 1]}',
      detail: "declinedOptionalDependencies is not an array of strings",
    },
    { title: "a top level that is an array", text: `[]`, detail: "the document is not an object" },
    { title: "a top level that is a string", text: `"x"`, detail: "the document is not an object" },
    { title: "a top level that is null", text: `null`, detail: "the document is not an object" },
    {
      title: "a marketplace named ../x",
      text: `{ "marketplaces": { "../x": { "source": "./x" } } }`,
      detail: `marketplace name "../x" must not contain path separators`,
    },
    {
      title: "a marketplace named a/b",
      text: `{ "marketplaces": { "a/b": { "source": "./x" } } }`,
      detail: `marketplace name "a/b" must not contain path separators`,
    },
    {
      title: "a marketplace named __proto__",
      text: `{ "marketplaces": { "__proto__": { "source": "./x" } } }`,
      detail: `marketplace name "__proto__" is reserved`,
    },
    {
      title: "a plugin named a/b",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "a/b": {} } } } }`,
      detail: `plugin name "a/b" must not contain path separators`,
    },
    {
      title: "a plugin named __proto__",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "__proto__": {} } } } }`,
      detail: `plugin name "__proto__" is reserved`,
    },
    {
      title: "a plugin named demo@other",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "demo@other": {} } } } }`,
      detail: `plugin name "demo@other" must not contain "@"`,
    },
    {
      title: "a workflow named ../w",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "p": { "resources": { "workflows": ["../w"] } } } } } }`,
      detail: `workflow name "../w" must not contain path separators`,
    },
    {
      title: "one bad plugin among good ones",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "good": {}, "bad": { "enabled": 1 }, "fine": {} } } } }`,
      detail: `enabled of plugin "bad" of marketplace "m" is not a boolean`,
    },
    {
      title: "a marketplaces member that is an array",
      text: `{ "marketplaces": [] }`,
      detail: "marketplaces is not an object",
    },
    {
      title: "a marketplace record that is not an object",
      text: `{ "marketplaces": { "m": 5 } }`,
      detail: `marketplace "m" is not an object`,
    },
    {
      title: "a null source",
      text: `{ "marketplaces": { "m": { "source": null } } }`,
      detail: `marketplace "m" has no source text`,
    },
    {
      title: "a number source",
      text: `{ "marketplaces": { "m": { "source": 7 } } }`,
      detail: `marketplace "m" has no source text`,
    },
    {
      title: "a source object without a string raw",
      text: `{ "marketplaces": { "m": { "source": { "kind": "path", "raw": 7 } } } }`,
      detail: `marketplace "m" has no source text`,
    },
    {
      title: "an empty source string",
      text: `{ "marketplaces": { "m": { "source": "" } } }`,
      detail: `marketplace "m" has no source text`,
    },
    {
      title: "a plugins member that is not an object",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": [] } } }`,
      detail: `plugins of marketplace "m" is not an object`,
    },
    {
      title: "a plugin record that is not an object",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "p": "x" } } } }`,
      detail: `plugin "p" of marketplace "m" is not an object`,
    },
    {
      title: "an enabled flag that is not a boolean",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "p": { "enabled": "yes" } } } } }`,
      detail: `enabled of plugin "p" of marketplace "m" is not a boolean`,
    },
    {
      title: "an unknown provenance",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "p": { "provenance": "other" } } } } }`,
      detail: `provenance of plugin "p" of marketplace "m" is not "explicit" or "dependency"`,
    },
    {
      title: "a dependency hold that is not a boolean",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "p": { "dependencyDisabled": "no" } } } } }`,
      detail: `dependencyDisabled of plugin "p" of marketplace "m" is not a boolean`,
    },
    {
      title: "a resources member that is an array",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "p": { "resources": [] } } } } }`,
      detail: `resources of plugin "p" of marketplace "m" is not an object`,
    },
    {
      title: "a workflows member that is a string",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "p": { "resources": { "workflows": "w" } } } } } }`,
      detail: `workflows of plugin "p" of marketplace "m" is not an array of strings`,
    },
    {
      title: "a workflows member that holds a number",
      text: `{ "marketplaces": { "m": { "source": "./m", "plugins": { "p": { "resources": { "workflows": ["w", 1] } } } } } }`,
      detail: `workflows of plugin "p" of marketplace "m" is not an array of strings`,
    },
  ];

  for (const { title, text, detail } of malformed) {
    test(`D-NBC-05: refuses ${title}`, async (t) => {
      // arrange
      const stateJsonPath = await stateFile(t, text);

      // act & assert
      await assert.rejects(readEarlierState(stateJsonPath), {
        name: "Error",
        message: schemaRefusal(stateJsonPath, detail),
      });
    });

    test(`D-NBC-05: redacts the refusal of ${title} to state.json and the remedy`, async (t) => {
      // arrange
      const stateJsonPath = await stateFile(t, text);

      // act
      const error = await readEarlierState(stateJsonPath).then(
        () => undefined,
        (rejection: unknown) => rejection,
      );

      // assert
      assert.ok(error instanceof Error);
      assert.strictEqual(
        redactAbsolutePaths(error.message),
        `state.json at state.json failed schema validation: ${detail}; ${REMEDY}`,
      );
      assert.strictEqual(classifyReadPassThrow(error), "unreadable");
    });
  }

  test("D-NBC-05: refuses text that is not JSON with its SyntaxError as the cause", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(t, "not json");

    // act
    const error = await readEarlierState(stateJsonPath).then(
      () => undefined,
      (rejection: unknown) => rejection,
    );

    // assert
    assert.ok(error instanceof Error);
    assert.ok(error.cause instanceof SyntaxError);
    assert.strictEqual(
      error.message,
      `state.json at ${stateJsonPath} is not valid JSON: ${error.cause.message}; ${REMEDY}`,
    );
    assert.strictEqual(
      redactAbsolutePaths(error.message),
      `state.json at state.json is not valid JSON: ${error.cause.message}; ${REMEDY}`,
    );
    assert.strictEqual(classifyReadPassThrow(error), "unparseable");
  });

  test("GEN-01: reads a state.json of the current generation", async (t) => {
    // arrange
    const stateJsonPath = await stateFile(
      t,
      `{ "schemaVersion": ${STATE_SCHEMA_VERSION}, "marketplaces": { "bare": { "source": "./bare" } } }`,
    );

    // act
    const view = await readEarlierState(stateJsonPath);

    // assert
    assert.deepStrictEqual(view, {
      marketplaces: [{ name: "bare", sourceText: "./bare", plugins: [] }],
      workflowNames: [],
    });
  });

  for (const { condition, schemaVersion } of [
    {
      condition: "a state.json one generation newer",
      schemaVersion: `${STATE_SCHEMA_VERSION + 1}`,
    },
    { condition: 'schema version "3" as unsupported', schemaVersion: `"3"` },
    { condition: "schema version null as unsupported", schemaVersion: "null" },
  ]) {
    test(`GEN-01 / D-NBC-05: refuses ${condition}`, async (t) => {
      // arrange
      const stateJsonPath = await stateFile(
        t,
        `{ "schemaVersion": ${schemaVersion}, "marketplaces": {} }`,
      );

      // act
      const error = await readEarlierState(stateJsonPath).then(
        () => undefined,
        (rejection: unknown) => rejection,
      );

      // assert
      assert.ok(error instanceof Error);
      assert.strictEqual(
        redactAbsolutePaths(error.message),
        `state.json at state.json has an unsupported schema version; ${REMEDY}`,
      );
      assert.strictEqual(classifyReadPassThrow(error), "unreadable");
    });
  }

  test("RST-06: passes a permission denial through unchanged", async (t) => {
    // arrange
    assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
    const stateJsonPath = await stateFile(t, "{}");
    await chmod(stateJsonPath, 0o000);
    t.after(() => chmod(stateJsonPath, 0o600).catch(() => undefined));

    // act
    const error = await readEarlierState(stateJsonPath).then(
      () => undefined,
      (rejection: unknown) => rejection,
    );

    // assert
    assert.ok(error instanceof Error);
    assert.strictEqual((error as NodeJS.ErrnoException).code, "EACCES");
    assert.strictEqual(classifyReadPassThrow(error), "permission denied");
  });
});

describe("configFromEarlierState", () => {
  test("RST-06: projects each record with MIG-01's entry rules and no autoupdate or pin", () => {
    // arrange
    const view = schema3View();

    // act
    const config = configFromEarlierState(view, {});

    // assert
    assert.deepStrictEqual(config, schema3Config());
  });

  test("FIX-02: leaves out a marketplace the local config declares, with its plugins", () => {
    // arrange
    const local = { marketplaces: { tools: { source: "./local-tools" } } };

    // act
    const config = configFromEarlierState(schema3View(), local);

    // assert
    assert.deepStrictEqual(config, {
      schemaVersion: 1,
      marketplaces: { fixtures: { source: "./fixtures-mp" } },
      plugins: { "demo@fixtures": {}, "quiet@fixtures": { enabled: false }, "held@fixtures": {} },
    });
  });

  test("FIX-02: leaves out only the plugin key the local config declares", () => {
    // arrange
    const local = { plugins: { "demo@fixtures": { enabled: false } } };

    // act
    const config = configFromEarlierState(schema3View(), local);

    // assert
    assert.deepStrictEqual(config, {
      schemaVersion: 1,
      marketplaces: { fixtures: { source: "./fixtures-mp" }, tools: { source: "owner/tools" } },
      plugins: { "quiet@fixtures": { enabled: false }, "held@fixtures": {}, "lint@tools": {} },
    });
  });

  test("UAT-01: projects a view with no marketplaces to undefined", () => {
    // arrange
    const view: EarlierStateView = { marketplaces: [], workflowNames: [] };

    // act
    const config = configFromEarlierState(view, {});

    // assert
    assert.strictEqual(config, undefined);
  });

  test("UAT-01: projects a view whose every marketplace the local config declares to undefined", () => {
    // arrange
    const local = {
      marketplaces: { fixtures: { source: "./a" }, tools: { source: "./b" } },
    };

    // act
    const config = configFromEarlierState(schema3View(), local);

    // assert
    assert.strictEqual(config, undefined);
  });

  test("RST-06: writes a projection that saveConfig accepts and loadConfig reads back", async (t) => {
    // arrange
    const scopeRoot = await tempDirectory(t);
    const configPath = path.join(scopeRoot, "claude-plugins.json");
    const config = configFromEarlierState(schema3View(), {}) ?? {};

    // act
    await saveConfig(configPath, config, scopeRoot);
    const loaded = await loadConfig(configPath);

    // assert
    assert.deepStrictEqual(loaded, {
      status: "valid",
      filePath: configPath,
      config: schema3Config(),
    });
  });
});

test("reset keeps checkout choices and header references without copying literal credentials", async (t) => {
  const tools = { kind: "github", raw: "acme/tools", path: "custom.json", sparsePaths: ["src"] };
  const remote = {
    kind: "hosted",
    raw: "https://example.org/tools.json",
    useStoredHeaders: true,
    headers: { Authorization: "never" },
  };
  const state = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: { tools: { source: tools }, remote: { source: remote } },
  };
  const view = await readEarlierState(await stateFile(t, JSON.stringify(state)));
  assert.ok(view);
  assert.deepEqual(configFromEarlierState(view, {})?.marketplaces, {
    tools: { source: tools.raw, options: { path: "custom.json", sparsePaths: ["src"] } },
    remote: { source: remote.raw, options: { useStoredHeaders: true } },
  });
});
