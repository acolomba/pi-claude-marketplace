import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  AgentOwnershipConflictError,
  AgentTargetOccupiedError,
  BridgeStagingError,
  CommandNameError,
  ContentOptionsUnavailableError,
  McpConfigFileError,
  McpServerCollisionError,
  McpServerKeyCollisionError,
  OptionInCommandError,
  RefusedPluginOptionError,
  ShellFormOptionReferenceError,
  SkillFrontmatterNodeError,
  StagedFrontmatterChangedError,
  SkillHookDataReferenceError,
  UnreadablePluginOptionsError,
  UnsetPluginOptionError,
  WorkflowsUnstageRefusedError,
  WorkflowTargetOccupiedError,
} from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { WorkflowPlacementRefusedError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { PathContainmentError } from "../../extensions/pi-claude-marketplace/shared/path-safety.ts";

import type { AgentOwnershipConflict } from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";

void ({
  generatedName: "pi-claude-marketplace-acme-bot",
  owner: { marketplace: "official", plugin: "acme" },
} satisfies AgentOwnershipConflict);
// @ts-expect-error an ownership conflict requires its owner
void ({ generatedName: "pi-claude-marketplace-acme-bot" } satisfies AgentOwnershipConflict);

// Both staging errors take the ambient `ErrorOptions` bag, whose only member is
// `cause`. A bag carrying anything else is a compile error at the construction
// site, so a caller cannot smuggle a field the base constructor silently drops.
void new BridgeStagingError("staging tmp failed", { cause: new Error("ENOSPC") });
// @ts-expect-error the staging options bag admits `cause` and nothing else
void new BridgeStagingError("staging tmp failed", { reason: "ENOSPC" });
void new CommandNameError("a", "/commands/a", { cause: new Error("bad segment") });
// @ts-expect-error the command-name options bag admits `cause` and nothing else
void new CommandNameError("a", "/commands/a", { cause: new Error("bad segment"), reason: "x" });

describe("AgentTargetOccupiedError", () => {
  test("D-PL4-08: names the target file only and keeps the full path in a field", () => {
    // arrange
    const target = "/home/me/project/.pi/agents/pi-claude-marketplace-acme-bot.md";

    // act
    const error = new AgentTargetOccupiedError(target);

    // assert
    assert.deepStrictEqual(
      { name: error.name, message: error.message, targetPath: error.targetPath },
      {
        name: "AgentTargetOccupiedError",
        message:
          "Cannot replace agent target with non-previous content at pi-claude-marketplace-acme-bot.md",
        targetPath: target,
      },
    );
  });
});

describe("AgentOwnershipConflictError", () => {
  test("exposes an empty ownership conflict collection exactly", () => {
    // arrange
    const conflicts = [] satisfies AgentOwnershipConflict[];

    // act
    const error = new AgentOwnershipConflictError(
      { marketplace: "official", plugin: "acme" },
      conflicts,
    );

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        conflicts: error.conflicts,
        conflictsFrozen: Object.isFrozen(error.conflicts),
        stagingFor: error.stagingFor,
        stagingForFrozen: Object.isFrozen(error.stagingFor),
      },
      {
        name: "AgentOwnershipConflictError",
        message: "Refusing to stage agents for official/acme: .",
        conflicts: [],
        conflictsFrozen: true,
        stagingFor: { marketplace: "official", plugin: "acme" },
        stagingForFrozen: true,
      },
    );
  });

  test("exposes one ownership conflict as a complete refusal", () => {
    // arrange
    const stagingFor = { marketplace: "official", plugin: "acme" };
    const conflicts = [
      {
        generatedName: "pi-claude-marketplace-acme-bot",
        owner: { marketplace: "official", plugin: "old-acme" },
      },
    ] satisfies AgentOwnershipConflict[];

    // act
    const error = new AgentOwnershipConflictError(stagingFor, conflicts);

    // assert
    assert.ok(error instanceof AgentOwnershipConflictError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        conflicts: error.conflicts,
        stagingFor: error.stagingFor,
        cause: error.cause,
      },
      {
        name: "AgentOwnershipConflictError",
        message:
          'Refusing to stage agents for official/acme: "pi-claude-marketplace-acme-bot" already owned by official/old-acme.',
        conflicts: [
          {
            generatedName: "pi-claude-marketplace-acme-bot",
            owner: { marketplace: "official", plugin: "old-acme" },
          },
        ],
        stagingFor: { marketplace: "official", plugin: "acme" },
        cause: undefined,
      },
    );
  });

  test("keeps several ownership conflicts in caller order", () => {
    // arrange
    const conflicts = [
      { generatedName: "n1", owner: { marketplace: "mp", plugin: "other1" } },
      { generatedName: "n2", owner: { marketplace: "mp", plugin: "other2" } },
      { generatedName: "n3", owner: { marketplace: "mp", plugin: "other3" } },
    ] satisfies AgentOwnershipConflict[];

    // act
    const error = new AgentOwnershipConflictError({ marketplace: "mp", plugin: "p" }, conflicts);

    // assert
    assert.deepStrictEqual(
      {
        message: error.message,
        conflicts: error.conflicts,
      },
      {
        message:
          'Refusing to stage agents for mp/p: "n1" already owned by mp/other1; "n2" already owned by mp/other2; "n3" already owned by mp/other3.',
        conflicts: [
          { generatedName: "n1", owner: { marketplace: "mp", plugin: "other1" } },
          { generatedName: "n2", owner: { marketplace: "mp", plugin: "other2" } },
          { generatedName: "n3", owner: { marketplace: "mp", plugin: "other3" } },
        ],
      },
    );
  });

  test("keeps equal generated names separate and ordered", () => {
    // arrange
    const conflicts = [
      { generatedName: "same", owner: { marketplace: "mp", plugin: "first" } },
      { generatedName: "same", owner: { marketplace: "mp", plugin: "second" } },
    ] satisfies AgentOwnershipConflict[];

    // act
    const error = new AgentOwnershipConflictError(
      { marketplace: "mp", plugin: "candidate" },
      conflicts,
    );

    // assert
    assert.deepStrictEqual(
      {
        message: error.message,
        conflicts: error.conflicts,
      },
      {
        message:
          'Refusing to stage agents for mp/candidate: "same" already owned by mp/first; "same" already owned by mp/second.',
        conflicts: [
          { generatedName: "same", owner: { marketplace: "mp", plugin: "first" } },
          { generatedName: "same", owner: { marketplace: "mp", plugin: "second" } },
        ],
      },
    );
  });

  test("copies mutable top-level constructor inputs", () => {
    // arrange
    const stagingFor = { marketplace: "mp", plugin: "candidate" };
    const conflicts = [
      { generatedName: "same", owner: { marketplace: "mp", plugin: "owner" } },
    ] satisfies AgentOwnershipConflict[];

    // act
    const error = new AgentOwnershipConflictError(stagingFor, conflicts);
    stagingFor.marketplace = "changed";
    stagingFor.plugin = "changed";
    conflicts.push({
      generatedName: "later",
      owner: { marketplace: "changed", plugin: "changed" },
    });

    // assert
    assert.deepStrictEqual(
      {
        message: error.message,
        conflicts: error.conflicts,
        stagingFor: error.stagingFor,
      },
      {
        message: 'Refusing to stage agents for mp/candidate: "same" already owned by mp/owner.',
        conflicts: [{ generatedName: "same", owner: { marketplace: "mp", plugin: "owner" } }],
        stagingFor: { marketplace: "mp", plugin: "candidate" },
      },
    );
  });

  test("freezes the exposed conflict collection and staging owner", () => {
    // arrange
    const conflicts = [
      { generatedName: "agent", owner: { marketplace: "mp", plugin: "owner" } },
    ] satisfies AgentOwnershipConflict[];

    // act
    const error = new AgentOwnershipConflictError(
      { marketplace: "mp", plugin: "candidate" },
      conflicts,
    );

    // assert
    assert.deepStrictEqual(
      {
        conflictsFrozen: Object.isFrozen(error.conflicts),
        stagingForFrozen: Object.isFrozen(error.stagingFor),
        conflicts: error.conflicts,
        stagingFor: error.stagingFor,
      },
      {
        conflictsFrozen: true,
        stagingForFrozen: true,
        conflicts: [{ generatedName: "agent", owner: { marketplace: "mp", plugin: "owner" } }],
        stagingFor: { marketplace: "mp", plugin: "candidate" },
      },
    );
  });
});

describe("McpServerCollisionError", () => {
  test("AFILE-05: exposes the owning and winning sources of an MCP collision refusal", () => {
    // arrange
    const serverName = "acme-server";
    const owningPath = "/home/.agents/mcp.json";
    const winningPath = "/home/.pi/agent/mcp-adapter.json";

    // act
    const error = new McpServerCollisionError(serverName, owningPath, winningPath);

    // assert
    assert.ok(error instanceof McpServerCollisionError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        serverName: error.serverName,
        owningPath: error.owningPath,
        winningPath: error.winningPath,
        cause: error.cause,
      },
      {
        name: "McpServerCollisionError",
        message:
          'Refusing to stage MCP server "acme-server": /home/.agents/mcp.json already defines it, and pi-mcp-adapter would load the definition in /home/.pi/agent/mcp-adapter.json.',
        serverName: "acme-server",
        owningPath: "/home/.agents/mcp.json",
        winningPath: "/home/.pi/agent/mcp-adapter.json",
        cause: undefined,
      },
    );
  });

  test("keeps adjacent server names, owning paths and winning paths distinct", () => {
    // arrange
    const firstServerName = "server";
    const secondServerName = "server-1";

    // act
    const firstError = new McpServerCollisionError(
      firstServerName,
      "/scope/mcp.json",
      "/scope/mcp-adapter.json",
    );
    const secondError = new McpServerCollisionError(
      secondServerName,
      "/scope/mcp-1.json",
      "/scope/mcp-1.json",
    );

    // assert
    assert.deepStrictEqual(
      [
        {
          message: firstError.message,
          serverName: firstError.serverName,
          owningPath: firstError.owningPath,
          winningPath: firstError.winningPath,
        },
        {
          message: secondError.message,
          serverName: secondError.serverName,
          owningPath: secondError.owningPath,
          winningPath: secondError.winningPath,
        },
      ],
      [
        {
          message:
            'Refusing to stage MCP server "server": /scope/mcp.json already defines it, and pi-mcp-adapter would load the definition in /scope/mcp-adapter.json.',
          serverName: "server",
          owningPath: "/scope/mcp.json",
          winningPath: "/scope/mcp-adapter.json",
        },
        {
          message:
            'Refusing to stage MCP server "server-1": /scope/mcp-1.json already defines it, and pi-mcp-adapter would load the definition in /scope/mcp-1.json.',
          serverName: "server-1",
          owningPath: "/scope/mcp-1.json",
          winningPath: "/scope/mcp-1.json",
        },
      ],
    );
  });

  test("ANAME-03: names the other source's key when it folds onto the staged key", () => {
    // arrange
    const otherKey = "plugin_my-tools_db_";

    // act
    const error = new McpServerCollisionError(
      "plugin_my_tools_db_",
      "/scope/mcp-adapter.json",
      "/scope/mcp-adapter.json",
      otherKey,
    );

    // assert
    assert.ok(error instanceof McpServerCollisionError);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        serverName: error.serverName,
        owningPath: error.owningPath,
        winningPath: error.winningPath,
        definedAs: error.definedAs,
      },
      {
        name: "McpServerCollisionError",
        message:
          'Refusing to stage MCP server "plugin_my_tools_db_": /scope/mcp-adapter.json already defines "plugin_my-tools_db_", which Pi treats as the same tool namespace because it does not tell "-" from "_".',
        serverName: "plugin_my_tools_db_",
        owningPath: "/scope/mcp-adapter.json",
        winningPath: "/scope/mcp-adapter.json",
        definedAs: "plugin_my-tools_db_",
      },
    );
  });

  test("ANAME-03: an other key equal to the staged key keeps the equal-key message and no definedAs", () => {
    // arrange
    const otherKey = "plugin_acme_db_";

    // act
    const error = new McpServerCollisionError(
      "plugin_acme_db_",
      "/scope/mcp.json",
      "/scope/mcp-adapter.json",
      otherKey,
    );

    // assert
    assert.deepStrictEqual(
      { message: error.message, definedAs: error.definedAs },
      {
        message:
          'Refusing to stage MCP server "plugin_acme_db_": /scope/mcp.json already defines it, and pi-mcp-adapter would load the definition in /scope/mcp-adapter.json.',
        definedAs: undefined,
      },
    );
  });
});

describe("McpServerKeyCollisionError", () => {
  test("ANAME-03: names the plugin, both servers and the one key they share", () => {
    // arrange
    const servers = ["a.b", "a_b"] as const;
    const keys = ["plugin_acme_a_b_", "plugin_acme_a_b_"] as const;

    // act
    const error = new McpServerKeyCollisionError("acme", servers, keys);

    // assert
    assert.ok(error instanceof McpServerKeyCollisionError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        pluginName: error.pluginName,
        servers: error.servers,
        keys: error.keys,
        cause: error.cause,
      },
      {
        name: "McpServerKeyCollisionError",
        message:
          'Refusing to stage MCP servers "a.b" and "a_b" of plugin "acme": both map to the server key "plugin_acme_a_b_".',
        pluginName: "acme",
        servers: ["a.b", "a_b"],
        keys: ["plugin_acme_a_b_", "plugin_acme_a_b_"],
        cause: undefined,
      },
    );
  });

  test("ANAME-03: names both keys when they differ only by - and _", () => {
    // arrange
    const servers = ["a-b", "a_b"] as const;
    const keys = ["plugin_acme_a-b_", "plugin_acme_a_b_"] as const;

    // act
    const error = new McpServerKeyCollisionError("acme", servers, keys);

    // assert
    assert.deepStrictEqual(
      {
        message: error.message,
        pluginName: error.pluginName,
        servers: error.servers,
        keys: error.keys,
      },
      {
        message:
          'Refusing to stage MCP servers "a-b" and "a_b" of plugin "acme": their server keys "plugin_acme_a-b_" and "plugin_acme_a_b_" differ only by "-" and "_", which Pi treats as one tool namespace.',
        pluginName: "acme",
        servers: ["a-b", "a_b"],
        keys: ["plugin_acme_a-b_", "plugin_acme_a_b_"],
      },
    );
  });
});

describe("McpConfigFileError", () => {
  for (const { defect, message } of [
    {
      defect: "invalid-jsonc",
      message: "MCP config /scope/mcp-adapter.json is not valid JSONC; it was left unchanged.",
    },
    {
      defect: "top-level-not-object",
      message:
        "MCP config /scope/mcp-adapter.json does not hold a JSON object; it was left unchanged.",
    },
    {
      defect: "mcpServers-not-object",
      message:
        'MCP config /scope/mcp-adapter.json has an "mcpServers" value that is not an object; it was left unchanged.',
    },
    {
      defect: "mcp-servers-not-object",
      message:
        'MCP config /scope/mcp-adapter.json has an "mcp-servers" value that is not an object; it was left unchanged.',
    },
    {
      defect: "marker-not-valid",
      message:
        'MCP config /scope/mcp-adapter.json has a plugin entry whose "_piClaudeMarketplace" marker is not valid; it was left unchanged.',
    },
  ] as const) {
    test(`AFILE-02: names the file and the ${defect} defect without a cause`, () => {
      // arrange
      const filePath = "/scope/mcp-adapter.json";

      // act
      const error = new McpConfigFileError(filePath, defect);

      // assert
      assert.ok(error instanceof McpConfigFileError);
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          filePath: error.filePath,
          defect: error.defect,
          cause: error.cause,
        },
        { name: "McpConfigFileError", message, filePath, defect, cause: undefined },
      );
    });
  }

  test("D-PG9-03: a marker-not-valid refusal names the entry and the marker member, escaped", () => {
    // arrange
    const marker = { server: "s\u001br", member: "defaultFields" };

    // act
    const error = new McpConfigFileError("/scope/mcp-adapter.json", "marker-not-valid", marker);

    // assert
    assert.deepStrictEqual(
      { message: error.message, marker: error.marker },
      {
        message:
          'MCP config /scope/mcp-adapter.json has the entry "s\\u001br" whose "_piClaudeMarketplace.defaultFields" is not valid; it was left unchanged.',
        marker,
      },
    );
  });
});

describe("WorkflowsUnstageRefusedError", () => {
  test("PI-14: carries a frozen copy of the removed names and the refusal as its cause", () => {
    // arrange
    const cause = new PathContainmentError("/saved", "/outside", "workflow envelope");
    const removedNames = ["acme:deploy"];

    // act
    const error = new WorkflowsUnstageRefusedError(removedNames, cause);
    removedNames.push("acme:later");

    // assert
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        removedNames: error.removedNames,
        cause: error.cause,
        refusal: error.refusal,
        frozen: Object.isFrozen(error.removedNames),
      },
      {
        name: "WorkflowsUnstageRefusedError",
        message: "Workflows unstage stopped on a containment refusal.",
        removedNames: ["acme:deploy"],
        cause,
        refusal: cause,
        frozen: true,
      },
    );
  });
});

describe("BridgeStagingError", () => {
  test("preserves its complete message and cause", () => {
    // arrange
    const cause = new Error("ENOSPC: no space left");

    // act
    const error = new BridgeStagingError("staging tmp failed", { cause });

    // assert
    assert.ok(error instanceof BridgeStagingError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        cause: error.cause,
      },
      {
        name: "BridgeStagingError",
        message: "staging tmp failed",
        cause,
      },
    );
  });

  test("exposes no cause when options are absent", () => {
    // arrange
    const message = "plain message";

    // act
    const error = new BridgeStagingError(message);

    // assert
    assert.ok(error instanceof BridgeStagingError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        cause: error.cause,
      },
      {
        name: "BridgeStagingError",
        message: "plain message",
        cause: undefined,
      },
    );
  });
});

describe("StagedFrontmatterChangedError", () => {
  test("D-RG17-09: names the component and carries the parse error", () => {
    // arrange
    const cause = new Error("Map keys must be unique");

    // act
    const error = new StagedFrontmatterChangedError('command "acme:deploy"', { cause });

    // assert
    assert.ok(error instanceof BridgeStagingError);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, cause: error.cause },
      {
        name: "StagedFrontmatterChangedError",
        message:
          'command "acme:deploy" cannot be staged, because writing paths and names into its frontmatter would change its keys, its tool limits or its agent',
        cause,
      },
    );
  });
});

describe("CommandNameError", () => {
  test("exposes the complete invalid command-source refusal", () => {
    // arrange
    const sourceName = "tools/bad name";
    const commandsDir = "/plugins/acme/commands";
    const cause = new Error("command name contains an invalid segment");

    // act
    const error = new CommandNameError(sourceName, commandsDir, { cause });

    // assert
    assert.ok(error instanceof CommandNameError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        sourceName: error.sourceName,
        commandsDir: error.commandsDir,
        cause: error.cause,
      },
      {
        name: "CommandNameError",
        message: 'invalid command source "tools/bad name" in "/plugins/acme/commands"',
        sourceName: "tools/bad name",
        commandsDir: "/plugins/acme/commands",
        cause,
      },
    );
  });

  test("keeps adjacent source names and directories distinct", () => {
    // arrange
    const firstSourceName = "a";
    const secondSourceName = "aa";

    // act
    const firstError = new CommandNameError(firstSourceName, "/commands/a");
    const secondError = new CommandNameError(secondSourceName, "/commands/aa");

    // assert
    assert.deepStrictEqual(
      [
        {
          message: firstError.message,
          sourceName: firstError.sourceName,
          commandsDir: firstError.commandsDir,
          cause: firstError.cause,
        },
        {
          message: secondError.message,
          sourceName: secondError.sourceName,
          commandsDir: secondError.commandsDir,
          cause: secondError.cause,
        },
      ],
      [
        {
          message: 'invalid command source "a" in "/commands/a"',
          sourceName: "a",
          commandsDir: "/commands/a",
          cause: undefined,
        },
        {
          message: 'invalid command source "aa" in "/commands/aa"',
          sourceName: "aa",
          commandsDir: "/commands/aa",
          cause: undefined,
        },
      ],
    );
  });
});

describe("WorkflowTargetOccupiedError", () => {
  for (const { holder, message } of [
    {
      holder: "project",
      message: 'workflow "p:wf" is already installed by the project scope',
    },
    { holder: "user", message: 'workflow "p:wf" is already installed by the user scope' },
    {
      holder: "home project",
      message: 'workflow "p:wf" is already installed by the project in your home folder',
    },
    {
      holder: "unknown",
      message:
        'workflow "p:wf" already exists, and no installation record this command could read claims it',
    },
  ] as const) {
    test(`WISO-02: names the workflow and the holder ${holder}, and no path`, () => {
      // act
      const error = new WorkflowTargetOccupiedError("p:wf", holder);

      // assert
      assert.ok(error instanceof WorkflowPlacementRefusedError);
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          reason: error.reason,
          workflow: error.workflow,
          holder: error.holder,
          cause: error.cause,
        },
        {
          name: "WorkflowTargetOccupiedError",
          message,
          reason: "workflow name taken",
          workflow: "p:wf",
          holder,
          cause: undefined,
        },
      );
    });
  }
});

describe("SkillFrontmatterNodeError", () => {
  for (const { skill, message } of [
    {
      skill: undefined,
      message:
        'The skill frontmatter holds "name" on line 2 in one node with other keys (name, description); write each key on its own line.',
    },
    {
      skill: "review",
      message:
        'The frontmatter of the skill "review" holds "name" on line 2 in one node with other keys (name, description); write each key on its own line.',
    },
  ]) {
    test(`WR-05: names the key, its line, the node's keys${skill === undefined ? "" : " and the skill"}`, () => {
      // arrange
      const keys = ["name", "description"];

      // act
      const error = new SkillFrontmatterNodeError("name", 2, keys, skill);

      // assert
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          key: error.key,
          line: error.line,
          keys: error.keys,
          skill: error.skill,
        },
        {
          name: "SkillFrontmatterNodeError",
          message,
          key: "name",
          line: 2,
          keys: ["name", "description"],
          skill,
        },
      );
    });
  }
});

describe("UnsetPluginOptionError", () => {
  for (const { remedies, message } of [
    { remedies: [], message: `Plugin option "token" isn't set.` },
    { remedies: ["Set it."], message: `Plugin option "token" isn't set. Set it.` },
    {
      remedies: ["Set it.", "Run /reload."],
      message: `Plugin option "token" isn't set. Set it. Run /reload.`,
    },
  ]) {
    test(`D-PO3-04: names the option, states ${remedies.length} remedies after it, and keeps the key`, () => {
      // act
      const error = new UnsetPluginOptionError("token", remedies);

      // assert
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        { name: error.name, message: error.message, key: error.key },
        { name: "UnsetPluginOptionError", message, key: "token" },
      );
    });
  }
});

describe("UnreadablePluginOptionsError", () => {
  test("D-PG10-25: names the key and the plugin, states a remedy that keeps the plugin's data, and keeps both", () => {
    // act
    const error = new UnreadablePluginOptionsError("demo@fixtures", "token");

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, plugin: error.plugin, key: error.key },
      {
        name: "UnreadablePluginOptionsError",
        message:
          `Plugin option "token" can't be read: the options in the install record of ` +
          `demo@fixtures do not parse. Disable and enable the plugin to restore them.`,
        plugin: "demo@fixtures",
        key: "token",
      },
    );
  });
});

describe("RefusedPluginOptionError", () => {
  test("D-PO1-04: names the key, then gives the reason word for word, and keeps both", () => {
    // arrange
    const reason = "count: It takes a number between 1 and 5.";

    // act
    const error = new RefusedPluginOptionError("count", reason);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, key: error.key, reason: error.reason },
      {
        name: "RefusedPluginOptionError",
        message:
          'Plugin option "count" has no usable value. count: It takes a number between 1 and 5.',
        key: "count",
        reason,
      },
    );
  });

  for (const { title, reason } of [
    { title: "a reason that ends with a period", reason: "count: It takes a number." },
    { title: "a reason with no period", reason: "count: It takes a number" },
  ]) {
    test(`D-PO2-07: puts the remedies after ${title}, with one period between them`, () => {
      // act
      const error = new RefusedPluginOptionError("count", reason, ["Do this.", "Then that."]);

      // assert
      assert.deepStrictEqual(
        { message: error.message, reason: error.reason },
        {
          message:
            'Plugin option "count" has no usable value. count: It takes a number. Do this. Then that.',
          reason,
        },
      );
    });
  }
});

describe("OptionInCommandError", () => {
  test("D-PO2-03: names the option and what its value holds, and keeps the key", () => {
    // act
    const error = new OptionInCommandError("dir");

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, key: error.key },
      {
        name: "OptionInCommandError",
        message:
          `Plugin option "dir" can't go into a shell command, because its value holds "$(", ` +
          "a backtick, or a line break.",
        key: "dir",
      },
    );
  });
});

describe("ContentOptionsUnavailableError", () => {
  test("D-PO2-07: names the skill or the command and gives the reason, and keeps both", () => {
    // act
    const error = new ContentOptionsUnavailableError("demo-greet", "nothing owns it.");

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, item: error.item, reason: error.reason },
      {
        name: "ContentOptionsUnavailableError",
        message: `Can't read the plugin options that "demo-greet" names: nothing owns it.`,
        item: "demo-greet",
        reason: "nothing owns it.",
      },
    );
  });
});

describe("ShellFormOptionReferenceError", () => {
  test("D-PG10-10: states Claude Code's refusal with the plugin and the command, and keeps both", () => {
    // arrange
    const command = "${CLAUDE_PLUGIN_ROOT}/hooks/run.sh ${user_config.mode}";

    // act
    const error = new ShellFormOptionReferenceError("demo@fixtures", command);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, plugin: error.plugin, command: error.command },
      {
        name: "ShellFormOptionReferenceError",
        message:
          "Hook from plugin demo@fixtures references ${user_config.*} in a shell-form command. " +
          "The substituted value would be re-parsed by the shell. Use exec form instead \u2014 " +
          '{"command": "<executable>", "args": ["${user_config.KEY}", ...]} \u2014 or read ' +
          "$CLAUDE_PLUGIN_OPTION_<KEY> from the hook's environment. Command: " +
          "${CLAUDE_PLUGIN_ROOT}/hooks/run.sh ${user_config.mode}",
        plugin: "demo@fixtures",
        command,
      },
    );
  });
});

describe("SkillHookDataReferenceError", () => {
  test("D-RG10-03: states Claude Code's refusal of a skill hook that names the plugin data directory, and keeps the plugin", () => {
    // act
    const error = new SkillHookDataReferenceError("demo@fixtures");

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, plugin: error.plugin },
      {
        name: "SkillHookDataReferenceError",
        message:
          "Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is " +
          "available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only).",
        plugin: "demo@fixtures",
      },
    );
  });
});
