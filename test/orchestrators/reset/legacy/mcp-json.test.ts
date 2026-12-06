// Owner suite for orchestrators/reset/legacy/mcp-json.ts.
//
// RST-05 / AMIG-01: each case writes the scope's `mcp.json` in a temporary
// directory, as release 0.19.2 wrote it, and reads or rewrites it there.

import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  readLegacyMcpJson,
  removeLegacyMcpJsonEntries,
} from "../../../../extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts";
import { McpConfigFileError } from "../../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { CHMOD_DENIAL_HINT, chmodDeniesThisProcess } from "../../../chmod-denial.ts";

const mine = { command: "mine-server", args: ["--port", "1"] };
const srv = {
  command: "node",
  args: ["srv.js"],
  _piClaudeMarketplace: { plugin: "alpha", marketplace: "fixtures" },
};
const other = {
  url: "https://example.test/mcp",
  _piClaudeMarketplace: { plugin: "demo", marketplace: "tools" },
};

/** The bytes release 0.19.2 wrote: two-space JSON and a trailing line feed. */
function releaseText(doc: unknown): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/**
 * A new `mcp.json` path in a directory of its own. After the case, the
 * directory is made writable again, in case it was made read-only, and removed.
 */
async function mcpJsonPath(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "reset-legacy-mcp-json-"));
  t.after(async () => {
    await chmod(directory, 0o700);
    await rm(directory, { recursive: true, force: true });
  });
  return path.join(directory, "mcp.json");
}

async function seededMcpJson(t: TestContext, text: string): Promise<string> {
  const filePath = await mcpJsonPath(t);
  await writeFile(filePath, text);
  return filePath;
}

/**
 * Makes `directory` read-only; `mcpJsonPath` restores its mode after the case.
 * A 0o555 directory stays writable for uid 0 with its default capabilities,
 * so the case is refused up front with the environment named.
 */
async function makeReadOnly(directory: string): Promise<void> {
  if (!(await chmodDeniesThisProcess())) {
    throw new Error(`A read-only directory cannot deny this process. ${CHMOD_DENIAL_HINT}`);
  }

  await chmod(directory, 0o555);
}

describe("readLegacyMcpJson", () => {
  test("returns the document of an mcp.json that holds marked entries (RST-05)", async (t) => {
    // arrange
    const servers = { mine, srv, other };
    const filePath = await seededMcpJson(t, releaseText({ mcpServers: servers }));

    // act
    const config = await readLegacyMcpJson(filePath);

    // assert
    assert.deepStrictEqual(config, {
      doc: { mcpServers: servers },
      serverKey: "mcpServers",
      serverMaps: new Map([["mcpServers", servers]]),
      hadComments: false,
    });
  });

  test("returns undefined for a missing mcp.json and leaves it missing", async (t) => {
    // arrange
    const filePath = await mcpJsonPath(t);

    // act
    const config = await readLegacyMcpJson(filePath);

    // assert
    assert.strictEqual(config, undefined);
    await assert.rejects(readFile(filePath), { code: "ENOENT" });
  });

  for (const { shape, text } of [
    { shape: "a blank file", text: "  \n" },
    { shape: "a file holding only a comment", text: "// my servers\n" },
    { shape: "an array top level", text: releaseText([{ mcpServers: { srv } }]) },
    { shape: "no mcpServers", text: releaseText({ settings: { srv } }) },
    { shape: "servers with no marker", text: releaseText({ mcpServers: { mine } }) },
    {
      shape: "a marker with no string plugin",
      text: releaseText({
        mcpServers: {
          srv: { ...srv, _piClaudeMarketplace: { plugin: 1, marketplace: "fixtures" } },
        },
      }),
    },
    {
      shape: "a string marker",
      text: releaseText({
        mcpServers: { srv: { ...srv, _piClaudeMarketplace: "alpha@fixtures" } },
      }),
    },
  ]) {
    test(`returns undefined for ${shape} and keeps its bytes (AMIG-01)`, async (t) => {
      // arrange
      const filePath = await seededMcpJson(t, text);

      // act
      const config = await readLegacyMcpJson(filePath);

      // assert
      assert.strictEqual(config, undefined);
      assert.strictEqual(await readFile(filePath, "utf8"), text);
    });
  }

  for (const { shape, text, defect } of [
    {
      shape: "text that is not valid JSONC",
      text: '{ "mcpServers": { "srv": ',
      defect: "invalid-jsonc",
    },
    {
      shape: "an mcpServers that is a string",
      text: releaseText({ mcpServers: "srv" }),
      defect: "mcpServers-not-object",
    },
  ] as const) {
    test(`rejects ${shape} with McpConfigFileError and keeps its bytes (D-NBC-05)`, async (t) => {
      // arrange
      const filePath = await seededMcpJson(t, text);

      // act & assert
      await assert.rejects(readLegacyMcpJson(filePath), (error: unknown) => {
        assert.ok(error instanceof McpConfigFileError);
        assert.strictEqual(error.filePath, filePath);
        assert.strictEqual(error.defect, defect);
        return true;
      });
      assert.strictEqual(await readFile(filePath, "utf8"), text);
    });
  }

  test("propagates a read error other than a parse error", async (t) => {
    // arrange
    const filePath = await mcpJsonPath(t);
    await mkdir(filePath);

    // act & assert
    await assert.rejects(readLegacyMcpJson(filePath), { code: "EISDIR", syscall: "read" });
  });
});

describe("removeLegacyMcpJsonEntries", () => {
  test("removes every marked entry and keeps the user's server (RST-05)", async (t) => {
    // arrange
    const filePath = await seededMcpJson(t, releaseText({ mcpServers: { mine, srv, other } }));
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);

    // act
    const notices = await removeLegacyMcpJsonEntries(filePath, config, "project");

    // assert
    assert.deepStrictEqual(notices, []);
    assert.deepStrictEqual(JSON.parse(await readFile(filePath, "utf8")), { mcpServers: { mine } });
  });

  test("keeps every other top-level member with its value and its place", async (t) => {
    // arrange
    const schema = "https://example.test/mcp.schema.json";
    const settings = { timeout: 30, servers: ["srv"] };
    const filePath = await seededMcpJson(
      t,
      releaseText({ $schema: schema, mcpServers: { srv, mine }, settings }),
    );
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);

    // act
    await removeLegacyMcpJsonEntries(filePath, config, "project");

    // assert
    assert.strictEqual(
      await readFile(filePath, "utf8"),
      [
        "{",
        `  "$schema": "${schema}",`,
        '  "mcpServers": {',
        '    "mine": {',
        '      "command": "mine-server",',
        '      "args": [',
        '        "--port",',
        '        "1"',
        "      ]",
        "    }",
        "  },",
        '  "settings": {',
        '    "timeout": 30,',
        '    "servers": [',
        '      "srv"',
        "    ]",
        "  }",
        "}",
        "",
      ].join("\n"),
    );
  });

  test("keeps an entry whose marker is not well formed (AMIG-01)", async (t) => {
    // arrange
    const noPlugin = { ...mine, _piClaudeMarketplace: { marketplace: "fixtures" } };
    const stringMarker = { ...mine, _piClaudeMarketplace: "alpha@fixtures" };
    const filePath = await seededMcpJson(
      t,
      releaseText({ mcpServers: { noPlugin, srv, stringMarker } }),
    );
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);

    // act
    await removeLegacyMcpJsonEntries(filePath, config, "project");

    // assert
    assert.deepStrictEqual(JSON.parse(await readFile(filePath, "utf8")), {
      mcpServers: { noPlugin, stringMarker },
    });
  });

  test("deletes an mcp.json left with no server and no other member", async (t) => {
    // arrange
    const filePath = await seededMcpJson(t, releaseText({ mcpServers: { srv, other } }));
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);

    // act
    const notices = await removeLegacyMcpJsonEntries(filePath, config, "project");

    // assert
    assert.deepStrictEqual(notices, []);
    await assert.rejects(readFile(filePath), { code: "ENOENT" });
  });

  test("writes back an emptied server map when another member remains", async (t) => {
    // arrange
    const filePath = await seededMcpJson(
      t,
      releaseText({ settings: { timeout: 30 }, mcpServers: { srv, other } }),
    );
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);

    // act
    const notices = await removeLegacyMcpJsonEntries(filePath, config, "project");

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(
      await readFile(filePath, "utf8"),
      '{\n  "settings": {\n    "timeout": 30\n  },\n  "mcpServers": {}\n}\n',
    );
  });

  test("reports dropped comments when it rewrites the file (AFILE-04)", async (t) => {
    // arrange
    const filePath = await seededMcpJson(
      t,
      '{\n  // my server stays\n  "mcpServers": { "mine": { "command": "mine-server" }, "srv": ' +
        '{ "command": "node", "_piClaudeMarketplace": { "plugin": "alpha", "marketplace": "fixtures" } } }\n}\n',
    );
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);

    // act
    const notices = await removeLegacyMcpJsonEntries(filePath, config, "project");

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "comments-dropped", scope: "project", file: "mcp.json" },
    ]);
    assert.strictEqual(
      await readFile(filePath, "utf8"),
      '{\n  "mcpServers": {\n    "mine": {\n      "command": "mine-server"\n    }\n  }\n}\n',
    );
  });

  test("reports dropped comments when it deletes the file (AFILE-04)", async (t) => {
    // arrange
    const filePath = await seededMcpJson(
      t,
      '{\n  "mcpServers": {\n    /* plugin server */ "srv": { "command": "node", ' +
        '"_piClaudeMarketplace": { "plugin": "alpha", "marketplace": "fixtures" } }\n  }\n}\n',
    );
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);

    // act
    const notices = await removeLegacyMcpJsonEntries(filePath, config, "project");

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "comments-dropped", scope: "project", file: "mcp.json" },
    ]);
    await assert.rejects(readFile(filePath), { code: "ENOENT" });
  });

  test("reports no dropped comments for a file with only trailing commas", async (t) => {
    // arrange
    const filePath = await seededMcpJson(
      t,
      '{\n  "mcpServers": {\n    "mine": { "command": "mine-server", },\n    "srv": { "command": "node", ' +
        '"_piClaudeMarketplace": { "plugin": "alpha", "marketplace": "fixtures", }, },\n  },\n}\n',
    );
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);

    // act
    const notices = await removeLegacyMcpJsonEntries(filePath, config, "project");

    // assert
    assert.deepStrictEqual(notices, []);
    assert.deepStrictEqual(JSON.parse(await readFile(filePath, "utf8")), {
      mcpServers: { mine: { command: "mine-server" } },
    });
  });

  test("names the scope it was given in the comment notice", async (t) => {
    // arrange
    const filePath = await seededMcpJson(
      t,
      `// written by an earlier release\n${releaseText({ mcpServers: { mine, srv } })}`,
    );
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);

    // act
    const notices = await removeLegacyMcpJsonEntries(filePath, config, "user");

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "comments-dropped", scope: "user", file: "mcp.json" },
    ]);
  });

  test("rejects with the write error and keeps the file's bytes", async (t) => {
    // arrange
    const text = releaseText({ mcpServers: { mine, srv } });
    const filePath = await seededMcpJson(t, text);
    const config = await readLegacyMcpJson(filePath);
    assert.ok(config !== undefined);
    await makeReadOnly(path.dirname(filePath));

    // act & assert
    await assert.rejects(removeLegacyMcpJsonEntries(filePath, config, "project"), {
      code: "EACCES",
    });
    assert.strictEqual(await readFile(filePath, "utf8"), text);
  });
});
