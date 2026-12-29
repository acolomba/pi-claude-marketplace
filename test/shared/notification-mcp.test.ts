import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  composeMcpConfigNoticesText,
  mcpConfigNoticeLine,
  printable,
} from "../../extensions/pi-claude-marketplace/shared/notification-mcp.ts";

describe("printable", () => {
  test("D-PL3-14: a format character and a line feed render as their escapes", () => {
    // act
    const rendered = printable("a\u202eb\nc");

    // assert
    assert.strictEqual(rendered, String.raw`a\u202eb\u000ac`);
  });

  test("D-PL3-14: text with no control or format character is unchanged", () => {
    // act
    const rendered = printable("helper@official");

    // assert
    assert.strictEqual(rendered, "helper@official");
  });
});

describe("mcpConfigNoticeLine", () => {
  test("AFILE-04: a notice renders its one line without a summary", () => {
    // act
    const line = mcpConfigNoticeLine({
      kind: "left-unchanged",
      scope: "user",
      file: "mcp.json",
    });

    // assert
    assert.strictEqual(
      line,
      "The user-scope mcp.json is not a valid MCP config, so it was left unchanged. Fix it before you install or update a plugin that has MCP servers.",
    );
  });
});

describe("composeMcpConfigNoticesText", () => {
  test("AFILE-04: one comments-dropped notice renders its exact bytes", () => {
    // act
    const text = composeMcpConfigNoticesText("comments-dropped", [
      { kind: "comments-dropped", scope: "user", file: "mcp-adapter.json" },
    ]);

    // assert
    assert.strictEqual(
      text,
      "MCP config comments removed.\n\nThe user-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
    );
  });

  test("AFILE-04: one left-unchanged notice renders its exact bytes", () => {
    // act
    const text = composeMcpConfigNoticesText("left-unchanged", [
      { kind: "left-unchanged", scope: "project", file: "mcp-adapter.json" },
    ]);

    // assert
    assert.strictEqual(
      text,
      "MCP config left unchanged.\n\nThe project-scope mcp-adapter.json is not a valid MCP config, so it was left unchanged. Fix it before you install or update a plugin that has MCP servers.",
    );
  });

  test("AFILE-04: comments-dropped notices for two scopes share one section with a line each", () => {
    // act
    const text = composeMcpConfigNoticesText("comments-dropped", [
      { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
      { kind: "comments-dropped", scope: "user", file: "mcp-adapter.json" },
    ]);

    // assert
    assert.strictEqual(
      text,
      "MCP config comments removed.\n\n" +
        "The project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.\n" +
        "The user-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
    );
  });

  test("AFILE-06: one override-kept notice renders its exact bytes", () => {
    // act
    const text = composeMcpConfigNoticesText("override-kept", [
      {
        kind: "override-kept",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "srv",
        fields: ["env", "headers"],
      },
    ]);

    // assert
    assert.strictEqual(
      text,
      'MCP server override kept.\n\nhello now provides "srv" in the project-scope mcp-adapter.json. Your override for "srv" is kept, but these fields of it stop applying: env, headers. It comes back when you uninstall or disable hello.',
    );
  });

  test("AFILE-06: control, line-separator and bidi characters in an override-kept field name render as \\u escapes", () => {
    // act
    const text = composeMcpConfigNoticesText("override-kept", [
      {
        kind: "override-kept",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "srv",
        fields: ["e\u001b[2Jn\nv", "he\u2028ad\u202eers"],
      },
    ]);

    // assert
    assert.strictEqual(
      text,
      'MCP server override kept.\n\nhello now provides "srv" in the project-scope mcp-adapter.json. Your override for "srv" is kept, but these fields of it stop applying: e\\u001b[2Jn\\u000av, he\\u2028ad\\u202eers. It comes back when you uninstall or disable hello.',
    );
  });

  test("AVAR-04: variables-missing notices for two servers render MCP server variables not set. with a line each", () => {
    // act
    const text = composeMcpConfigNoticesText("variables-missing", [
      {
        kind: "variables-missing",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_alpha_",
        names: ["DD_API_KEY", "DD_SITE"],
      },
      {
        kind: "variables-missing",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_beta_",
        names: ["BETA_TOKEN"],
      },
    ]);

    // assert
    assert.strictEqual(
      text,
      "MCP server variables not set.\n\n" +
        'Server "plugin_hello_alpha_" from hello in the project-scope mcp-adapter.json uses environment variables that were not set at install: DD_API_KEY, DD_SITE.\n' +
        'Server "plugin_hello_beta_" from hello in the user-scope mcp-adapter.json uses environment variables that were not set at install: BETA_TOKEN.',
    );
  });

  test("AVAR-05: credentials-blanked notices for two servers render MCP server credentials withheld. with a line each", () => {
    // act
    const text = composeMcpConfigNoticesText("credentials-blanked", [
      {
        kind: "credentials-blanked",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_alpha_",
        names: ["ANTHROPIC_API_KEY", "AWS_SESSION_TOKEN"],
      },
      {
        kind: "credentials-blanked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_beta_",
        names: ["NPM_TOKEN"],
      },
    ]);

    // assert
    assert.strictEqual(
      text,
      "MCP server credentials withheld.\n\n" +
        'Server "plugin_hello_alpha_" from hello in the project-scope mcp-adapter.json references credential variables that Claude Code never sends to a remote server: ANTHROPIC_API_KEY, AWS_SESSION_TOKEN. They were written as empty values.\n' +
        'Server "plugin_hello_beta_" from hello in the user-scope mcp-adapter.json references credential variables that Claude Code never sends to a remote server: NPM_TOKEN. They were written as empty values.',
    );
  });

  for (const { reason, cause } of [
    {
      reason: "not-https",
      cause:
        "is not an https server, so its entry no longer holds your caFile: pi-mcp-adapter accepts a caFile only on an https server.",
    },
    {
      reason: "origin-changed",
      cause:
        "is now an https server, but your caFile was set for another origin or for a server with no url, so its entry no longer holds it: pi-mcp-adapter uses a caFile only for the origin of the server's url. Set it on the entry again if the server at the new origin needs it.",
    },
    {
      reason: "url-unresolved",
      cause:
        "has a new url, and its old or new url names a variable that is not set or does not read as a url, so the two origins could not be compared and its entry no longer holds your caFile. Set it on the entry again if the server needs it.",
    },
    {
      reason: "entry-removed",
      cause:
        "was removed, and your caFile on it was not kept with your other fields: a caFile applies only to the url it was set for, and this extension keeps no url for a removed server. Set it on the entry again if the server comes back.",
    },
  ] as const) {
    test(`D-PG9-14: a ${reason} ca-file-removed line names the server, its plugin, and only that cause, with control characters escaped`, () => {
      // act
      const text = composeMcpConfigNoticesText("ca-file-removed", [
        {
          kind: "ca-file-removed",
          scope: "project",
          file: "mcp-adapter.json",
          plugin: "he\u202ello",
          server: "s\u001br",
          reason,
        },
      ]);

      // assert
      assert.strictEqual(
        text,
        `MCP server caFile removed.\n\nServer "s\\u001br" from he\\u202ello in the project-scope mcp-adapter.json ${cause}`,
      );
    });
  }

  test("D-PG10-21: an option-blocked line names the server, its plugin, the file, and each key, with control characters escaped", () => {
    // act
    const text = composeMcpConfigNoticesText("option-blocked", [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "he\u202ello",
        server: "s\u001br",
        marketplace: "mp",
        names: ["token", "a\u2028b"],
        reason: "unset",
      },
    ]);

    // assert
    assert.strictEqual(
      text,
      'MCP server left out.\n\nServer "s\\u001br" from he\\u202ello is held back in the user-scope mcp-adapter.json, because it names plugin options that have no value: token, a\\u2028b. Run /claude:plugin configure he\\u202ello@mp KEY=VALUE to save a new value, and then run /reload.',
    );
  });

  for (const { unread, files } of [
    { unread: ["claude-plugins.secrets.json"], files: "claude-plugins.secrets.json" },
    {
      unread: ["claude-plugins.json", "claude-plugins.secrets.json"],
      files: "claude-plugins.json and claude-plugins.secrets.json",
    },
  ] as const) {
    test(`D-PO1-08 / D-PO4-02: an option-blocked line with the reason unreadable names ${files}`, () => {
      // act
      const text = composeMcpConfigNoticesText("option-blocked", [
        {
          kind: "option-blocked",
          scope: "user",
          file: "mcp-adapter.json",
          plugin: "hello",
          server: "srv",
          marketplace: "mp",
          names: ["token"],
          reason: "unreadable",
          unread,
        },
      ]);

      // assert
      assert.strictEqual(
        text,
        `MCP server left out.\n\nServer "srv" from hello is held back in the user-scope mcp-adapter.json, because the saved option values in ${files} cannot be read: token. Correct the user's ${files}, and then run /reload.`,
      );
    });
  }

  for (const { reason, line } of [
    {
      reason: "unreadable",
      line: "because the saved option values in claude-plugins.json cannot be read: count, mode. Correct the user's claude-plugins.json, and then run /reload.",
    },
    {
      reason: "refused",
      line: "because the saved values of these plugin options cannot be used: count, mode. Run /claude:plugin configure hello@mp KEY=VALUE to save a new value, and then run /reload.",
    },
    {
      reason: "too-long",
      line: "because the values of these plugin options are too long for an environment variable (over 128 KB): count, mode. Run /claude:plugin configure hello@mp KEY=VALUE to save a new value, and then run /reload.",
    },
  ] as const) {
    test(`D-PO1-05: an option-blocked line with the reason ${reason} says what to correct`, () => {
      // act
      const text = composeMcpConfigNoticesText("option-blocked", [
        {
          kind: "option-blocked",
          scope: "user",
          file: "mcp-adapter.json",
          plugin: "hello",
          server: "srv",
          marketplace: "mp",
          names: ["count", "mode"],
          reason,
        },
      ]);

      // assert
      assert.strictEqual(
        text,
        `MCP server left out.\n\nServer "srv" from hello is held back in the user-scope mcp-adapter.json, ${line}`,
      );
    });
  }

  for (const { label, notice, line } of [
    {
      label: "an option that the plugin does not declare",
      notice: { names: ["a\u2028b"], reason: "unset", undeclared: ["a\u2028b"] },
      line: "because it names plugin options that have no value: a\\u2028b. The plugin does not declare a\\u2028b, and no saved option can have this name.",
    },
    {
      label: "an option with no value while the secrets file cannot be read",
      notice: { names: ["tool"], reason: "unset", unread: ["claude-plugins.secrets.json"] },
      line: "because it names plugin options that have no value: tool. Correct the user's claude-plugins.secrets.json first, because its values cannot be read. Run /claude:plugin configure hello@mp KEY=VALUE to save a new value, and then run /reload.",
    },
    {
      label: "an undeclared option with no value",
      notice: { names: ["region"], reason: "unset", undeclared: ["region"] },
      line: 'because it names plugin options that have no value: region. /claude:plugin configure cannot save region, because the plugin does not declare it. You can write or correct the value by hand in the entry of hello@mp in "pluginConfigs" in the user\'s claude-plugins.json, and then run /reload.',
    },
    {
      label: "an undeclared option whose saved value holds a home path",
      notice: { names: ["tool", "region"], reason: "home-path", undeclared: ["region"] },
      line: 'because plugin options at the start of its command or arguments hold a home path: tool, region. Run /claude:plugin configure hello@mp KEY=VALUE to save a new value, and then run /reload. /claude:plugin configure cannot save region, because the plugin does not declare it. Change or remove the value by hand in the entry of hello@mp in "pluginConfigs" in the user\'s claude-plugins.json, and then run /reload.',
    },
  ] as const) {
    test(`D-PO1-07: an option-blocked line gives the way out for ${label}`, () => {
      // act
      const text = composeMcpConfigNoticesText("option-blocked", [
        {
          kind: "option-blocked",
          scope: "user",
          file: "mcp-adapter.json",
          plugin: "hello",
          marketplace: "mp",
          server: "srv",
          ...notice,
        },
      ]);

      // assert
      assert.strictEqual(
        text,
        `MCP server left out.\n\nServer "srv" from hello is held back in the user-scope mcp-adapter.json, ${line}`,
      );
    });
  }

  test("D-PG10-11: a home-path option-blocked line names the server, its plugin, the file, and each key, with control characters escaped", () => {
    // act
    const text = composeMcpConfigNoticesText("option-blocked", [
      {
        kind: "option-blocked",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "he\u202ello",
        server: "s\u001br",
        marketplace: "mp",
        names: ["tool", "a\u2028b"],
        reason: "home-path",
      },
    ]);

    // assert
    assert.strictEqual(
      text,
      'MCP server left out.\n\nServer "s\\u001br" from he\\u202ello is held back in the project-scope mcp-adapter.json, because plugin options at the start of its command or arguments hold a home path: tool, a\\u2028b. Run /claude:plugin configure he\\u202ello@mp KEY=VALUE to save a new value, and then run /reload.',
    );
  });

  test("AFILE-06, AVAR-04, AVAR-05, ANAME-07: line separators and format characters in plugin and server names render as \\u escapes in the other MCP config notices", () => {
    // arrange
    const names = {
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "he\u2028ll\u202eo",
      server: "s\u2028r\u202ev",
    } as const;

    // act
    const texts = [
      composeMcpConfigNoticesText("override-kept", [
        { kind: "override-kept", ...names, fields: ["env"] },
      ]),
      composeMcpConfigNoticesText("variables-missing", [
        { kind: "variables-missing", ...names, names: ["API_URL"] },
      ]),
      composeMcpConfigNoticesText("credentials-blanked", [
        { kind: "credentials-blanked", ...names, names: ["ANTHROPIC_API_KEY"] },
      ]),
      composeMcpConfigNoticesText("tool-rules-unenforced", [
        { kind: "tool-rules-unenforced", ...names, fields: ["toolPermissions"] },
      ]),
    ];

    // assert
    assert.deepStrictEqual(texts, [
      'MCP server override kept.\n\nhe\\u2028ll\\u202eo now provides "s\\u2028r\\u202ev" in the project-scope mcp-adapter.json. Your override for "s\\u2028r\\u202ev" is kept, but these fields of it stop applying: env. It comes back when you uninstall or disable he\\u2028ll\\u202eo.',
      'MCP server variables not set.\n\nServer "s\\u2028r\\u202ev" from he\\u2028ll\\u202eo in the project-scope mcp-adapter.json uses environment variables that were not set at install: API_URL.',
      'MCP server credentials withheld.\n\nServer "s\\u2028r\\u202ev" from he\\u2028ll\\u202eo in the project-scope mcp-adapter.json references credential variables that Claude Code never sends to a remote server: ANTHROPIC_API_KEY. They were written as empty values.',
      'MCP server tool rules not enforced.\n\nServer "s\\u2028r\\u202ev" from he\\u2028ll\\u202eo in the project-scope mcp-adapter.json declares tool permission rules that pi-mcp-adapter does not enforce: toolPermissions. Its tools run without these rules.',
    ]);
  });

  test("D-PO5-03: an entry-fields-dropped line names the server, its plugin, the file, and each field, with control characters escaped", () => {
    // act
    const text = composeMcpConfigNoticesText("entry-fields-dropped", [
      {
        kind: "entry-fields-dropped",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "he\u202ello",
        server: "s\u001br",
        fields: ["caFile", "a\u2028b"],
      },
    ]);

    // assert
    assert.strictEqual(
      text,
      'MCP server fields dropped.\n\nServer "s\\u001br" from he\\u202ello no longer has an entry in the project-scope mcp-adapter.json, because its command, arguments, or address hold a secret. It runs without an entry, and these fields that you set on the entry do not apply to it: caFile, a\\u2028b.',
    );
  });

  for (const { holder, place, cause } of [
    {
      holder: "installation",
      place: {},
      cause:
        "another installed plugin, or he\\u202ello in the other scope, has a server with this name. Disable or uninstall one of the two, and then run /reload.",
    },
    {
      holder: "user-file",
      place: { file: "mcp-adapter.json" },
      cause:
        "the user-scope mcp-adapter.json has an entry with this name. Remove the entry, and then run /reload.",
    },
    {
      holder: "project-file",
      place: { file: "mcp-adapter.json" },
      cause:
        "the project-scope mcp-adapter.json has an entry with this name. Remove the entry, and then run /reload.",
    },
    {
      holder: "other",
      place: {},
      cause:
        "pi-mcp-adapter already has a server with this name. Run /reload. If you see this message again, another MCP configuration file or another extension uses the name. Remove or rename the server there.",
    },
  ] as const) {
    test(`D-PO5-03: a server-name-taken line with the holder ${holder} says what has the name and what to do, with control characters escaped`, () => {
      // act
      const text = composeMcpConfigNoticesText("server-name-taken", [
        {
          kind: "server-name-taken",
          scope: "project",
          ...place,
          plugin: "he\u202ello",
          server: "s\u001br",
          holder,
        },
      ]);

      // assert
      assert.strictEqual(
        text,
        `MCP server name taken.\n\nServer "s\\u001br" from he\\u202ello in the project scope was not started, because ${cause}`,
      );
    });
  }

  for (const { label, tools, starts, fact } of [
    {
      label: "one tool",
      tools: ["e\u2028cho"],
      starts: true,
      fact: 'does not get these tools of the server "s\\u001br": e\\u2028cho.',
    },
    {
      label: "two tools",
      tools: ["echo", "ping"],
      starts: true,
      fact: 'does not get these tools of the server "s\\u001br": echo, ping.',
    },
    {
      label: "a denied tool",
      tools: [],
      starts: true,
      fact: 'does not get the server "s\\u001br", because the agent denies one or more of its tools.',
    },
    {
      label: "one tool, for an agent that has no other tool",
      tools: ["echo"],
      starts: false,
      fact: 'does not get these tools of the server "s\\u001br": echo. No tool of the agent\'s list is left, so pi-subagents does not start the agent.',
    },
    {
      label: "two tools, for an agent that has no other tool",
      tools: ["echo", "ping"],
      starts: false,
      fact: 'does not get these tools of the server "s\\u001br": echo, ping. No tool of the agent\'s list is left, so pi-subagents does not start the agent.',
    },
    {
      label: "a denied tool, for an agent that has no other tool",
      tools: [],
      starts: false,
      fact: 'does not get the server "s\\u001br", because the agent denies one or more of its tools. No tool of the agent\'s list is left, so pi-subagents does not start the agent.',
    },
  ]) {
    test(`D-PO5-04: an agent-grant-left-out line gives the fact on ${label} and the way to all tools, with control characters escaped`, () => {
      // act
      const text = composeMcpConfigNoticesText("agent-grant-left-out", [
        {
          kind: "agent-grant-left-out",
          scope: "project",
          plugin: "de\u202emo",
          server: "s\u001br",
          agent: "demo:run\u0007ner",
          serverTool: "mcp__s\u001br",
          tools,
          starts,
        },
      ]);

      // assert
      assert.strictEqual(
        text,
        `MCP tools of an agent left out.\n\nAgent "demo:run\\u0007ner" from de\\u202emo in the project scope ${fact} The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server. To give the agent all of them, name mcp__s\\u001br in the tools of a pi-subagents agent override.`,
      );
    });
  }

  test("D-PO5-04: an agent-not-updated line names the agent and the way out, with control characters escaped", () => {
    // act
    const text = composeMcpConfigNoticesText("agent-not-updated", [
      {
        kind: "agent-not-updated",
        scope: "project",
        plugin: "de\u202emo",
        agent: "demo:run\u0007ner",
      },
    ]);

    // assert
    assert.strictEqual(
      text,
      'Agent not updated.\n\nAgent "demo:run\\u0007ner" from de\\u202emo in the project scope was not brought up to date, because another Pi process or command was changing the same scope. Until then, pi-subagents can refuse to start it, or it can use an earlier option value. Run /reload.',
    );
  });

  for (const scope of ["user", "project"] as const) {
    test(`D-PO5-03: the lines on a server's own text name the ${scope} scope and no file when the server has no entry`, () => {
      // arrange
      const subject = { scope, plugin: "hello", server: "srv" } as const;

      // act
      const lines = [
        mcpConfigNoticeLine({ kind: "variables-missing", ...subject, names: ["DD_SITE"] }),
        mcpConfigNoticeLine({ kind: "credentials-blanked", ...subject, names: ["NPM_TOKEN"] }),
        mcpConfigNoticeLine({
          kind: "tool-rules-unenforced",
          ...subject,
          fields: ["toolPermissions"],
        }),
        mcpConfigNoticeLine({
          kind: "option-blocked",
          ...subject,
          marketplace: "mp",
          names: ["count"],
          reason: "refused",
        }),
      ];

      // assert
      assert.deepStrictEqual(lines, [
        `Server "srv" from hello in the ${scope} scope uses environment variables that were not set at install: DD_SITE.`,
        `Server "srv" from hello in the ${scope} scope references credential variables that Claude Code never sends to a remote server: NPM_TOKEN. The server gets empty values for them.`,
        `Server "srv" from hello in the ${scope} scope declares tool permission rules that pi-mcp-adapter does not enforce: toolPermissions. Its tools run without these rules.`,
        `Server "srv" from hello is held back in the ${scope} scope, because the saved values of these plugin options cannot be used: count. Run /claude:plugin configure hello@mp KEY=VALUE to save a new value, and then run /reload.`,
      ]);
    });
  }
});
