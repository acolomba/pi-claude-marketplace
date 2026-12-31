import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  checkOwnedMcpServers,
  unstageAllOwnedMcpServers,
  unstageMcpServers,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/unstage.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { McpConfigFileError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { CHMOD_DENIAL_HINT, chmodDeniesThisProcess } from "../../chmod-denial.ts";

async function createScope(
  t: TestContext,
  prefix: string,
): Promise<{ cwd: string; locations: ReturnType<typeof locationsFor> }> {
  const cwd = await mkdtemp(path.join(tmpdir(), prefix));
  t.after(() => rm(cwd, { recursive: true, force: true, maxRetries: 3 }));

  return { cwd, locations: locationsFor("project", cwd) };
}

/**
 * Points `filePath` at a readable file inside a directory the test makes
 * read-only, so the file reads normally and an atomic write to it fails.
 * Returns the directory, which the case unlocks after acting.
 */
async function lockedLink(
  t: TestContext,
  cwd: string,
  filePath: string,
  bytes: string,
): Promise<string> {
  // A 0o555 directory stays writable for uid 0 with its default capabilities,
  // so the write this helper exists to refuse would succeed. Refuse up front and
  // name the environment.
  if (!(await chmodDeniesThisProcess())) {
    throw new Error(`lockedLink cannot deny this process. ${CHMOD_DENIAL_HINT}`);
  }

  const lockedDirectory = path.join(cwd, "locked");
  const target = path.join(lockedDirectory, path.basename(filePath));
  await mkdir(lockedDirectory, { recursive: true });
  await writeFile(target, bytes, "utf8");
  await mkdir(path.dirname(filePath), { recursive: true });
  await symlink(target, filePath);
  t.after(async () => {
    await chmod(lockedDirectory, 0o700).catch(() => undefined);
  });
  await chmod(lockedDirectory, 0o555);
  return lockedDirectory;
}

function errnoFields(error: unknown): Record<string, unknown> {
  const filesystemError = error as NodeJS.ErrnoException;
  return { code: filesystemError.code, syscall: filesystemError.syscall };
}

test("removes every exact owner and preserves the complete foreign document", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-owned-");
  const storedBytes = `{
  "version": 3,
  "mcpServers": {
    "owned-first": {
      "command": "owned-a",
      "args": ["--stdio"],
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "official"
      }
    },
    "same-plugin-other-marketplace": {
      "command": "foreign-marketplace",
      "env": {
        "KEEP": "marketplace"
      },
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "community"
      }
    },
    "same-marketplace-other-plugin": {
      "command": "foreign-plugin",
      "_piClaudeMarketplace": {
        "plugin": "beta",
        "marketplace": "official"
      }
    },
    "unmarked": {
      "command": "foreign-unmarked",
      "args": ["one", "two"],
      "disabled": false
    },
    "__proto__": {
      "command": "foreign-prototype",
      "env": {
        "SAFE": "yes"
      }
    },
    "constructor": {
      "command": "foreign-constructor"
    },
    "owned-last": {
      "command": "owned-b",
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "official"
      }
    }
  },
  "foreignTopLevel": {
    "enabled": true,
    "labels": ["keep", "exact"]
  }
}
`;
  const expectedBytes = `{
  "version": 3,
  "mcpServers": {
    "same-plugin-other-marketplace": {
      "command": "foreign-marketplace",
      "env": {
        "KEEP": "marketplace"
      },
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "community"
      }
    },
    "same-marketplace-other-plugin": {
      "command": "foreign-plugin",
      "_piClaudeMarketplace": {
        "plugin": "beta",
        "marketplace": "official"
      }
    },
    "unmarked": {
      "command": "foreign-unmarked",
      "args": [
        "one",
        "two"
      ],
      "disabled": false
    },
    "__proto__": {
      "command": "foreign-prototype",
      "env": {
        "SAFE": "yes"
      }
    },
    "constructor": {
      "command": "foreign-constructor"
    }
  },
  "foreignTopLevel": {
    "enabled": true,
    "labels": [
      "keep",
      "exact"
    ]
  }
}
`;
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });
  const rewrittenBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
  const rewrittenDocument = JSON.parse(rewrittenBytes) as {
    mcpServers: Record<string, unknown>;
  };

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["owned-first", "owned-last"],
    warnings: [],
    notices: [],
    written: [{ path: locations.mcpAdapterJsonPath, bytes: Buffer.from(expectedBytes) }],
  });
  assert.strictEqual(rewrittenBytes, expectedBytes);
  assert.strictEqual(Object.hasOwn(rewrittenDocument.mcpServers, "__proto__"), true);
  assert.strictEqual(Object.getPrototypeOf(rewrittenDocument.mcpServers), Object.prototype);
  assert.strictEqual(({} as Record<string, unknown>).command, undefined);
});

test("returns an empty frozen result without materializing a missing document", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-missing-");

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });
  const storedMetadata = await stat(locations.mcpAdapterJsonPath).catch((error: unknown) => error);

  // assert
  assert.deepStrictEqual(unstage, { removedNames: [], warnings: [], notices: [], written: [] });
  assert.strictEqual(Object.isFrozen(unstage.removedNames), true);
  assert.strictEqual(Object.isFrozen(unstage.warnings), true);
  assert.strictEqual(Object.isFrozen(unstage.notices), true);
  assert.ok(storedMetadata instanceof Error);
  assert.strictEqual((storedMetadata as NodeJS.ErrnoException).code, "ENOENT");
});

test("treats an unavailable parent path as a missing document", async (t) => {
  // arrange
  const { cwd, locations } = await createScope(t, "mcp-unstage-not-directory-");
  const scopeRootBytes = "occupied by a file\n";
  await writeFile(path.join(cwd, ".pi"), scopeRootBytes, "utf8");

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });
  const retainedBytes = await readFile(path.join(cwd, ".pi"), "utf8");

  // assert
  assert.deepStrictEqual(unstage, { removedNames: [], warnings: [], notices: [], written: [] });
  assert.strictEqual(retainedBytes, scopeRootBytes);
});

test("rethrows an ordinary document read failure unchanged", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-read-failure-");
  await mkdir(locations.mcpAdapterJsonPath, { recursive: true });

  // act & assert
  await assert.rejects(
    () =>
      unstageMcpServers({
        locations,
        marketplaceName: "official",
        pluginName: "acme",
      }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      const filesystemError = error as NodeJS.ErrnoException;
      assert.deepStrictEqual(
        {
          constructor: filesystemError.constructor,
          // The errno message is not projected: later runtime majors append the offending path to
          // it. The code, errno and syscall it derives from are the contract.
          name: filesystemError.name,
          code: filesystemError.code,
          errno: filesystemError.errno,
          syscall: filesystemError.syscall,
        },
        {
          constructor: Error,
          name: "Error",
          code: "EISDIR",
          errno: -21,
          syscall: "read",
        },
      );
      return true;
    },
  );
});

test("D-PG9-03: rejects a file whose entry of the plugin holds a malformed marker member", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-malformed-marker-");
  const storedBytes = `${JSON.stringify({
    mcpServers: {
      plugin_acme_server_: {
        command: "plugin-command",
        _piClaudeMarketplace: { plugin: "acme", marketplace: "official", pluginSetFields: "x" },
      },
    },
  })}\n`;
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

  // act & assert
  await assert.rejects(
    () =>
      unstageMcpServers({
        locations,
        marketplaceName: "official",
        pluginName: "acme",
      }),
    (error: unknown) => {
      assert.ok(error instanceof McpConfigFileError);
      assert.deepStrictEqual(
        { filePath: error.filePath, defect: error.defect, cause: error.cause },
        { filePath: locations.mcpAdapterJsonPath, defect: "marker-not-valid", cause: undefined },
      );
      return true;
    },
  );
  assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
});

test("AFILE-02: rejects invalid JSONC with a typed error and no cause", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-malformed-");
  const storedBytes = "{";
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

  // act & assert
  await assert.rejects(
    () =>
      unstageMcpServers({
        locations,
        marketplaceName: "official",
        pluginName: "acme",
      }),
    (error: unknown) => {
      assert.ok(error instanceof McpConfigFileError);
      assert.deepStrictEqual(
        { filePath: error.filePath, defect: error.defect, cause: error.cause },
        { filePath: locations.mcpAdapterJsonPath, defect: "invalid-jsonc", cause: undefined },
      );
      return true;
    },
  );
  assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
});

for (const { description, storedBytes } of [
  { description: "null", storedBytes: "null\n" },
  { description: "a number", storedBytes: "17\n" },
  { description: "a string", storedBytes: '"foreign"\n' },
  { description: "a boolean", storedBytes: "true\n" },
  { description: "an array", storedBytes: '[{"foreign":true}]\n' },
]) {
  test(`preserves ${description} top-level document without rewriting it`, async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-unstage-primitive-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");
    const storedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

    // act
    const unstage = await unstageMcpServers({
      locations,
      marketplaceName: "official",
      pluginName: "acme",
    });
    const retainedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
    const retainedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

    // assert
    assert.deepStrictEqual(unstage, { removedNames: [], warnings: [], notices: [], written: [] });
    assert.strictEqual(retainedBytes, storedBytes);
    assert.deepStrictEqual(
      {
        ino: retainedMetadata.ino,
        size: retainedMetadata.size,
        mtimeNs: retainedMetadata.mtimeNs,
        ctimeNs: retainedMetadata.ctimeNs,
      },
      {
        ino: storedMetadata.ino,
        size: storedMetadata.size,
        mtimeNs: storedMetadata.mtimeNs,
        ctimeNs: storedMetadata.ctimeNs,
      },
    );
  });
}

for (const { description, storedBytes } of [
  {
    description: "a document without mcpServers",
    storedBytes: '{"foreignTopLevel":{"keep":true}}\n',
  },
  {
    description: "a document with no matching owner",
    storedBytes:
      '{"mcpServers":{"foreign":{"command":"keep","_piClaudeMarketplace":{"plugin":"other","marketplace":"official"}},"unmarked":{"command":"keep-too"}},"keep":3}\n',
  },
]) {
  test(`preserves ${description} byte-for-byte without rewriting it`, async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-unstage-noop-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");
    const storedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

    // act
    const unstage = await unstageMcpServers({
      locations,
      marketplaceName: "official",
      pluginName: "acme",
    });
    const retainedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
    const retainedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

    // assert
    assert.deepStrictEqual(unstage, { removedNames: [], warnings: [], notices: [], written: [] });
    assert.strictEqual(retainedBytes, storedBytes);
    assert.deepStrictEqual(
      {
        ino: retainedMetadata.ino,
        size: retainedMetadata.size,
        mtimeNs: retainedMetadata.mtimeNs,
        ctimeNs: retainedMetadata.ctimeNs,
      },
      {
        ino: storedMetadata.ino,
        size: storedMetadata.size,
        mtimeNs: storedMetadata.mtimeNs,
        ctimeNs: storedMetadata.ctimeNs,
      },
    );
  });
}

for (const { description, storedBytes, defect } of [
  {
    description: "a null mcpServers field",
    storedBytes: '{"mcpServers":null,"keep":true}\n',
    defect: "mcpServers-not-object",
  },
  {
    description: "a string mcpServers field",
    storedBytes: '{"mcpServers":"foreign","keep":true}\n',
    defect: "mcpServers-not-object",
  },
  {
    description: "an array mcpServers field",
    storedBytes: '{"mcpServers":[{"command":"foreign"}],"keep":true}\n',
    defect: "mcpServers-not-object",
  },
  {
    description: "a boolean mcpServers field",
    storedBytes: '{"mcpServers":true,"keep":true}\n',
    defect: "mcpServers-not-object",
  },
  {
    description: "a number mcpServers field",
    storedBytes: '{"mcpServers":17,"keep":true}\n',
    defect: "mcpServers-not-object",
  },
  {
    description: "an array mcp-servers field",
    storedBytes: '{"mcp-servers":[],"keep":true}\n',
    defect: "mcp-servers-not-object",
  },
] as const) {
  test(`AFILE-02: rejects ${description} without changing the scoped document`, async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-unstage-malformed-field-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");
    const storedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

    // act & assert
    await assert.rejects(
      () =>
        unstageMcpServers({
          locations,
          marketplaceName: "official",
          pluginName: "acme",
        }),
      (error: unknown) => {
        assert.ok(error instanceof McpConfigFileError);
        assert.deepStrictEqual(
          { filePath: error.filePath, defect: error.defect, cause: error.cause },
          { filePath: locations.mcpAdapterJsonPath, defect, cause: undefined },
        );
        return true;
      },
    );
    const retainedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
    const retainedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });
    assert.strictEqual(retainedBytes, storedBytes);
    assert.deepStrictEqual(
      {
        ino: retainedMetadata.ino,
        size: retainedMetadata.size,
        mtimeNs: retainedMetadata.mtimeNs,
        ctimeNs: retainedMetadata.ctimeNs,
      },
      {
        ino: storedMetadata.ino,
        size: storedMetadata.size,
        mtimeNs: storedMetadata.mtimeNs,
        ctimeNs: storedMetadata.ctimeNs,
      },
    );
  });
}

test("AFILE-01: removes owned entries under both server keys and keeps a marker-less stub", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-both-keys-");
  const storedBytes =
    '{"mcp-servers":{"old":{"command":"old-server","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}},"theirs":{"command":"their-server"}},"mcpServers":{"old":{"disabled":true},"owned":{"command":"owned-server","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}}}}\n';
  const expectedBytes = `{
  "mcp-servers": {
    "theirs": {
      "command": "their-server"
    }
  },
  "mcpServers": {
    "old": {
      "disabled": true
    }
  }
}
`;
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["owned", "old"],
    warnings: [],
    notices: [],
    written: [{ path: locations.mcpAdapterJsonPath, bytes: Buffer.from(expectedBytes) }],
  });
  assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), expectedBytes);
});

test("AFILE-01: writes an owned entry's kept override back marker-less in place", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-kept-override-");
  const storedBytes =
    '{"mcpServers":{"first":{"command":"first"},"server":{"command":"owned-server","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"official","keptOverride":{"disabled":true,"env":{"STUB_TOKEN":"stub-secret"}}}},"last":{"command":"last"}}}\n';
  const expectedBytes = `{
  "mcpServers": {
    "first": {
      "command": "first"
    },
    "server": {
      "disabled": true,
      "env": {
        "STUB_TOKEN": "stub-secret"
      }
    },
    "last": {
      "command": "last"
    }
  }
}
`;
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });
  const rewrittenBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["server"],
    warnings: [],
    notices: [
      { kind: "override-restored", scope: "project", file: "mcp-adapter.json", server: "server" },
    ],
    written: [{ path: locations.mcpAdapterJsonPath, bytes: Buffer.from(expectedBytes) }],
  });
  assert.strictEqual(rewrittenBytes, expectedBytes);
});

test("removes owned prototype-named servers and keeps foreign inherited names", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-prototype-names-");
  const storedBytes =
    '{"mcpServers":{"__proto__":{"command":"owned-proto","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}},"constructor":{"command":"owned-constructor","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}},"toString":{"command":"foreign-method","_piClaudeMarketplace":{"plugin":"other","marketplace":"official"}},"hasOwnProperty":{"command":"foreign-own"}},"keep":"top-level"}\n';
  const expectedBytes = `{
  "mcpServers": {
    "toString": {
      "command": "foreign-method",
      "_piClaudeMarketplace": {
        "plugin": "other",
        "marketplace": "official"
      }
    },
    "hasOwnProperty": {
      "command": "foreign-own"
    }
  },
  "keep": "top-level"
}
`;
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });
  const rewrittenBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["__proto__", "constructor"],
    warnings: [],
    notices: [],
    written: [{ path: locations.mcpAdapterJsonPath, bytes: Buffer.from(expectedBytes) }],
  });
  assert.strictEqual(rewrittenBytes, expectedBytes);
});

test("leaves the first rewritten document unchanged on a second unstage", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-idempotent-");
  const storedBytes =
    '{"mcpServers":{"owned":{"command":"remove","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}},"foreign":{"command":"keep","env":{"A":"1"}}},"keep":true}\n';
  const expectedBytes = `{
  "mcpServers": {
    "foreign": {
      "command": "keep",
      "env": {
        "A": "1"
      }
    }
  },
  "keep": true
}
`;
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

  // act
  const firstUnstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });
  const firstBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
  const firstMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });
  const secondUnstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });
  const secondBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
  const secondMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

  // assert
  assert.deepStrictEqual(firstUnstage, {
    removedNames: ["owned"],
    warnings: [],
    notices: [],
    written: [{ path: locations.mcpAdapterJsonPath, bytes: Buffer.from(expectedBytes) }],
  });
  assert.deepStrictEqual(secondUnstage, {
    removedNames: [],
    warnings: [],
    notices: [],
    written: [],
  });
  assert.strictEqual(firstBytes, expectedBytes);
  assert.strictEqual(secondBytes, expectedBytes);
  assert.deepStrictEqual(
    {
      ino: secondMetadata.ino,
      size: secondMetadata.size,
      mtimeNs: secondMetadata.mtimeNs,
      ctimeNs: secondMetadata.ctimeNs,
    },
    {
      ino: firstMetadata.ino,
      size: firstMetadata.size,
      mtimeNs: firstMetadata.mtimeNs,
      ctimeNs: firstMetadata.ctimeNs,
    },
  );
});

test("RMV-03: removes the plugin's entries from mcp-adapter.json and leaves the scope's mcp.json unchanged", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-legacy-");
  const legacyStoredBytes =
    '{"mcpServers":{"owned":{"command":"old","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}},"user":{"command":"user"}}}\n';
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{"mcpServers":{"owned":{"command":"new","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}},"user":{"command":"user"}}}\n',
    "utf8",
  );
  await writeFile(locations.mcpJsonPath, legacyStoredBytes, "utf8");
  const legacyStoredMetadata = await stat(locations.mcpJsonPath, { bigint: true });
  const adapterExpectedBytes =
    '{\n  "mcpServers": {\n    "user": {\n      "command": "user"\n    }\n  }\n}\n';

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });
  const legacyMetadata = await stat(locations.mcpJsonPath, { bigint: true });

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["owned"],
    warnings: [],
    notices: [],
    written: [{ path: locations.mcpAdapterJsonPath, bytes: Buffer.from(adapterExpectedBytes) }],
  });
  assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), adapterExpectedBytes);
  assert.strictEqual(await readFile(locations.mcpJsonPath, "utf8"), legacyStoredBytes);
  assert.deepStrictEqual(
    { ino: legacyMetadata.ino, mtimeNs: legacyMetadata.mtimeNs },
    { ino: legacyStoredMetadata.ino, mtimeNs: legacyStoredMetadata.mtimeNs },
  );
});

test("D-08-02: the adapter file stores a removed entry's user choices", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-choices-");
  const owned = '{"plugin":"acme","marketplace":"official"}';
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    `{"mcpServers":{"plugin_acme_srv_":{"command":"new","disabled":true,"openUi":true,"_piClaudeMarketplace":${owned}}}}\n`,
    "utf8",
  );

  // act
  await unstageMcpServers({ locations, marketplaceName: "official", pluginName: "acme" });
  const adapterDoc: unknown = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(adapterDoc, {
    mcpServers: {},
    _piClaudeMarketplace: {
      serverChoices: {
        plugin_acme_srv_: {
          plugin: "acme",
          marketplace: "official",
          fields: { disabled: true, openUi: true },
        },
      },
    },
  });
});

test("RMV-03: an unparseable mcp.json does not stop the unstage of mcp-adapter.json", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-legacy-invalid-");
  const legacyStoredBytes = '{"mcpServers":{"owned":}\n';
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{"mcpServers":{"owned":{"command":"owned","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}}}}\n',
    "utf8",
  );
  await writeFile(locations.mcpJsonPath, legacyStoredBytes, "utf8");

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["owned"],
    warnings: [],
    notices: [],
    written: [
      { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
    ],
  });
  assert.strictEqual(await readFile(locations.mcpJsonPath, "utf8"), legacyStoredBytes);
});

test("RMV-03: creates no mcp.json when none exists", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-legacy-absent-");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{"mcpServers":{"owned":{"command":"owned","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}}}}\n',
    "utf8",
  );

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });
  const legacyMetadata = await stat(locations.mcpJsonPath).catch((error: unknown) => error);

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["owned"],
    warnings: [],
    notices: [],
    written: [
      { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
    ],
  });
  assert.strictEqual(
    await readFile(locations.mcpAdapterJsonPath, "utf8"),
    '{\n  "mcpServers": {}\n}\n',
  );
  assert.ok(legacyMetadata instanceof Error);
  assert.strictEqual((legacyMetadata as NodeJS.ErrnoException).code, "ENOENT");
});

test("AFILE-04: reports dropped comments for a commented mcp-adapter.json it rewrites", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-adapter-comments-");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{\n  // user note\n  "mcpServers": {"owned":{"command":"owned","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}}}\n}\n',
    "utf8",
  );

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["owned"],
    warnings: [],
    notices: [{ kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" }],
    written: [
      { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
    ],
  });
  assert.strictEqual(Object.isFrozen(unstage.notices), true);
  assert.strictEqual(Object.isFrozen(unstage.written), true);
  assert.strictEqual(
    await readFile(locations.mcpAdapterJsonPath, "utf8"),
    '{\n  "mcpServers": {}\n}\n',
  );
});

test("AFILE-04: reports nothing for a commented file with no owned entry", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-comments-foreign-");
  const storedBytes = '// user note\n{"mcpServers":{"user":{"command":"user"}}}\n';
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });

  // assert
  assert.deepStrictEqual(unstage, { removedNames: [], warnings: [], notices: [], written: [] });
  assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
});

test("AFILE-06: a rewrite reports its comments notice, then one override-restored fact per override it writes back", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-override-restored-");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '// adapter\n{"mcpServers":{"first":{"command":"first","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official","keptOverride":{"env":{"FIRST":"first-secret"}}}},"plain":{"command":"plain","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}},"second":{"command":"second","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"official","keptOverride":{"disabled":true}}}}}\n',
    "utf8",
  );

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["first", "plain", "second"],
    warnings: [],
    notices: [
      { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
      { kind: "override-restored", scope: "project", file: "mcp-adapter.json", server: "first" },
      { kind: "override-restored", scope: "project", file: "mcp-adapter.json", server: "second" },
    ],
    written: [
      {
        path: locations.mcpAdapterJsonPath,
        bytes: Buffer.from(
          '{\n  "mcpServers": {\n    "first": {\n      "env": {\n        "FIRST": "first-secret"\n      }\n    },\n    "second": {\n      "disabled": true\n    }\n  }\n}\n',
        ),
      },
    ],
  });
});

test("D-PG9-14: an unstage reports each adapter entry it removes with a user caFile, after its override-restored facts", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-ca-file-removed-");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{"mcpServers":{"remote":{"url":"https://acme.example/mcp","caFile":"/ca.pem","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}},"stub":{"command":"stub","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"official","keptOverride":{"disabled":true}}}}}\n',
    "utf8",
  );

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });

  // assert
  assert.deepStrictEqual(unstage.notices, [
    { kind: "override-restored", scope: "project", file: "mcp-adapter.json", server: "stub" },
    {
      kind: "ca-file-removed",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "acme",
      server: "remote",
      reason: "entry-removed",
    },
  ]);
});

test("AFILE-06: an unstage that removes an entry whose kept override the user's later enable emptied reports no override-restored fact", async (t) => {
  // arrange
  const { locations } = await createScope(t, "mcp-unstage-override-emptied-");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{"mcpServers":{"srv":{"command":"srv","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official","keptOverride":{"disabled":true}}}}}\n',
    "utf8",
  );

  // act
  const unstage = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  });

  // assert
  assert.deepStrictEqual(unstage, {
    removedNames: ["srv"],
    warnings: [],
    notices: [],
    written: [
      { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
    ],
  });
});

test("rethrows a failed adapter write unchanged", async (t) => {
  // arrange
  const { cwd, locations } = await createScope(t, "mcp-unstage-adapter-write-failure-");
  const lockedDirectory = await lockedLink(
    t,
    cwd,
    locations.mcpAdapterJsonPath,
    '{"mcpServers":{"first":{"command":"first","_piClaudeMarketplace":{"plugin":"acme","marketplace":"official"}}}}\n',
  );

  // act
  const failure = await unstageMcpServers({
    locations,
    marketplaceName: "official",
    pluginName: "acme",
  }).then(
    () => undefined,
    (error: unknown) => error,
  );
  await chmod(lockedDirectory, 0o700);

  // assert
  assert.deepStrictEqual(errnoFields(failure), { code: "EACCES", syscall: "open" });
});

describe("unstageAllOwnedMcpServers", () => {
  const acme = '{"plugin":"acme","marketplace":"official"}';
  const beta = '{"plugin":"beta","marketplace":"community"}';

  test("RST-02: removes every owner's marked entries and keeps the user's entries, members, and server choices", async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-unstage-all-owners-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      `{"mcpServers":{"a1":{"command":"a1","_piClaudeMarketplace":${acme}},"mine":{"command":"mine"},"b1":{"command":"b1","_piClaudeMarketplace":${beta}},"a2":{"command":"a2","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"official","keptOverride":{"disabled":true}}}},"foreignTopLevel":{"keep":true},"_piClaudeMarketplace":{"serverChoices":{"old":{"plugin":"gamma","marketplace":"official","fields":{"timeout":5}}}}}\n`,
      "utf8",
    );

    const removals: string[] = [];

    // act
    const unstage = await unstageAllOwnedMcpServers(locations, (server) => {
      removals.push(server);
    });
    const adapterDoc: unknown = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8"));

    // assert
    assert.deepStrictEqual(removals, ["a1", "a2", "b1"]);
    assert.deepStrictEqual(unstage, {
      removedNames: ["a1", "a2", "b1"],
      notices: [
        { kind: "override-restored", scope: "project", file: "mcp-adapter.json", server: "a2" },
      ],
    });
    assert.deepStrictEqual(adapterDoc, {
      mcpServers: { mine: { command: "mine" }, a2: { disabled: true } },
      foreignTopLevel: { keep: true },
      _piClaudeMarketplace: {
        serverChoices: {
          old: { plugin: "gamma", marketplace: "official", fields: { timeout: 5 } },
        },
      },
    });
  });

  test("AFILE-04: reports dropped comments once for a commented file of two owners", async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-unstage-all-comments-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      `{\n  // user note\n  "mcpServers": {"a1":{"command":"a1","_piClaudeMarketplace":${acme}},"b1":{"command":"b1","_piClaudeMarketplace":${beta}}}\n}\n`,
      "utf8",
    );

    // act
    const unstage = await unstageAllOwnedMcpServers(locations);

    // assert
    assert.deepStrictEqual(unstage, {
      removedNames: ["a1", "b1"],
      notices: [{ kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" }],
    });
    assert.strictEqual(
      await readFile(locations.mcpAdapterJsonPath, "utf8"),
      '{\n  "mcpServers": {}\n}\n',
    );
  });

  for (const { description, storedBytes } of [
    { description: "no marked entry", storedBytes: '{"mcpServers":{"mine":{"command":"mine"}}}\n' },
    { description: "an array top level", storedBytes: '[{"foreign":true}]\n' },
  ]) {
    test(`leaves a file with ${description} unwritten`, async (t) => {
      // arrange
      const { locations } = await createScope(t, "mcp-unstage-all-unwritten-");
      await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
      await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");
      const storedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

      // act
      const unstage = await unstageAllOwnedMcpServers(locations);
      const retainedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

      // assert
      assert.deepStrictEqual(unstage, { removedNames: [], notices: [] });
      assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
      assert.deepStrictEqual(
        { ino: retainedMetadata.ino, mtimeNs: retainedMetadata.mtimeNs },
        { ino: storedMetadata.ino, mtimeNs: storedMetadata.mtimeNs },
      );
    });
  }

  test("creates no mcp-adapter.json when none exists", async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-unstage-all-absent-");

    // act
    const unstage = await unstageAllOwnedMcpServers(locations);
    const adapterMetadata = await stat(locations.mcpAdapterJsonPath).catch(
      (error: unknown) => error,
    );

    // assert
    assert.deepStrictEqual(unstage, { removedNames: [], notices: [] });
    assert.strictEqual((adapterMetadata as NodeJS.ErrnoException).code, "ENOENT");
  });

  test("AFILE-02: refuses invalid JSONC and keeps the file's bytes", async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-unstage-all-invalid-");
    const storedBytes = `{"mcpServers":{"a1":{"command":"a1","_piClaudeMarketplace":${acme}}`;
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

    // act & assert
    await assert.rejects(
      () => unstageAllOwnedMcpServers(locations),
      (error: unknown) => {
        assert.ok(error instanceof McpConfigFileError);
        assert.deepStrictEqual(
          { filePath: error.filePath, defect: error.defect },
          { filePath: locations.mcpAdapterJsonPath, defect: "invalid-jsonc" },
        );
        return true;
      },
    );
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
  });

  test("AFILE-02: a malformed marker of the second owner refuses the file before the first owner's write", async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-unstage-all-malformed-");
    const storedBytes = `{"mcpServers":{"a1":{"command":"a1","_piClaudeMarketplace":${acme}},"b1":{"command":"b1","_piClaudeMarketplace":{"plugin":"beta","marketplace":"community","keptOverride":"stub"}}}}\n`;
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

    // act & assert
    await assert.rejects(
      () => unstageAllOwnedMcpServers(locations),
      (error: unknown) => {
        assert.ok(error instanceof McpConfigFileError);
        assert.deepStrictEqual(
          { defect: error.defect, marker: error.marker },
          { defect: "marker-not-valid", marker: { server: "b1", member: "keptOverride" } },
        );
        return true;
      },
    );
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
  });

  test("keeps the marked entries of the legacy mcp.json, which earlier releases wrote", async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-unstage-all-legacy-");
    const legacyBytes = `{"mcpServers":{"srv":{"command":"old","_piClaudeMarketplace":${acme}}}}\n`;
    await mkdir(path.dirname(locations.mcpJsonPath), { recursive: true });
    await writeFile(locations.mcpJsonPath, legacyBytes, "utf8");

    // act
    const unstage = await unstageAllOwnedMcpServers(locations);

    // assert
    assert.deepStrictEqual(unstage, { removedNames: [], notices: [] });
    assert.strictEqual(await readFile(locations.mcpJsonPath, "utf8"), legacyBytes);
  });
});

describe("checkOwnedMcpServers", () => {
  const acme = '{"plugin":"acme","marketplace":"official"}';

  test("RST-02: accepts well-formed markers and leaves the file unwritten", async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-check-owned-valid-");
    const storedBytes = `{"mcpServers":{"a1":{"command":"a1","_piClaudeMarketplace":${acme}},"mine":{"command":"mine"}}}\n`;
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");
    const storedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

    // act
    const count = await checkOwnedMcpServers(locations);
    const retainedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

    // assert
    assert.strictEqual(count, 1);
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
    assert.deepStrictEqual(
      { ino: retainedMetadata.ino, mtimeNs: retainedMetadata.mtimeNs },
      { ino: storedMetadata.ino, mtimeNs: storedMetadata.mtimeNs },
    );
  });

  test("AFILE-02: refuses a malformed marker of any owner and keeps the file's bytes", async (t) => {
    // arrange
    const { locations } = await createScope(t, "mcp-check-owned-malformed-");
    const storedBytes = `{"mcpServers":{"a1":{"command":"a1","_piClaudeMarketplace":${acme}},"b1":{"command":"b1","_piClaudeMarketplace":{"plugin":"beta","marketplace":"community","keptOverride":"stub"}}}}\n`;
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

    // act & assert
    await assert.rejects(
      () => checkOwnedMcpServers(locations),
      (error: unknown) => {
        assert.ok(error instanceof McpConfigFileError);
        assert.deepStrictEqual(
          { defect: error.defect, marker: error.marker },
          { defect: "marker-not-valid", marker: { server: "b1", member: "keptOverride" } },
        );
        return true;
      },
    );
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
  });
});
