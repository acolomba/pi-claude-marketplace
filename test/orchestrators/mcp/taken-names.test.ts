import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { CLAUDE_MARKETPLACE_MARKER_KEY } from "../../../extensions/pi-claude-marketplace/bridges/mcp/marker.ts";
import { takenNameNotice } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/taken-names.ts";

import type {
  NameHolder,
  WantedServer,
} from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/taken-names.ts";

const USER_SERVER: WantedServer = {
  scope: "user",
  marketplace: "mp",
  plugin: "demo",
  key: "plugin_demo_srv_",
};
const PROJECT_SERVER: WantedServer = { ...USER_SERVER, scope: "project" };

/** An entry that this extension wrote for `plugin` of `marketplace`. */
function pluginEntry(plugin: string, marketplace = "mp"): Readonly<Record<string, unknown>> {
  return { command: "node", [CLAUDE_MARKETPLACE_MARKER_KEY]: { plugin, marketplace } };
}

describe("takenNameNotice", () => {
  for (const { what, server, holder } of [
    {
      what: "a server of the user whose own entry is still in the file",
      server: USER_SERVER,
      holder: { kind: "entry", scope: "user", entry: pluginEntry("demo") },
    },
    {
      what: "a server of the project whose own entry is still in the file",
      server: PROJECT_SERVER,
      holder: { kind: "entry", scope: "project", entry: pluginEntry("demo") },
    },
    {
      what: "a server of the user that the plugin's entry in the project scope replaces",
      server: USER_SERVER,
      holder: { kind: "entry", scope: "project", entry: pluginEntry("demo") },
    },
    {
      what: "a server of the user that the plugin's server in the project scope replaces",
      server: USER_SERVER,
      holder: { kind: "server", server: PROJECT_SERVER },
    },
    {
      what: "a server that the user turned off in the user's file",
      server: USER_SERVER,
      holder: { kind: "entry", scope: "user", entry: { disabled: true } },
    },
    {
      what: "a server that the user turned off in the project's file",
      server: USER_SERVER,
      holder: { kind: "entry", scope: "project", entry: { disabled: true } },
    },
  ] satisfies readonly { what: string; server: WantedServer; holder: NameHolder }[]) {
    test(`D-PO5-03: gives no notice on ${what}`, () => {
      // act
      const notice = takenNameNotice(server, holder);

      // assert
      assert.strictEqual(notice, undefined);
    });
  }

  for (const { what, server, holder } of [
    {
      what: "an entry of the same plugin in the user scope has the name of a project's server",
      server: PROJECT_SERVER,
      holder: { kind: "entry", scope: "user", entry: pluginEntry("demo") },
    },
    {
      what: "a server of the same plugin in the user scope has the name of a project's server",
      server: PROJECT_SERVER,
      holder: { kind: "server", server: USER_SERVER },
    },
    {
      what: "an entry of another plugin has the name",
      server: USER_SERVER,
      holder: { kind: "entry", scope: "project", entry: pluginEntry("demo_srv") },
    },
    {
      what: "a held-back entry of another plugin has the name",
      server: USER_SERVER,
      holder: {
        kind: "entry",
        scope: "user",
        entry: { ...pluginEntry("demo_srv"), disabled: true },
      },
    },
    {
      what: "a server of another plugin has the name",
      server: USER_SERVER,
      holder: { kind: "server", server: { ...PROJECT_SERVER, plugin: "demo_srv" } },
    },
    {
      what: "an entry of a plugin of the same name from another marketplace has the name",
      server: USER_SERVER,
      holder: { kind: "entry", scope: "user", entry: pluginEntry("demo", "other") },
    },
    {
      what: "a server of a plugin of the same name from another marketplace has the name",
      server: USER_SERVER,
      holder: { kind: "server", server: { ...PROJECT_SERVER, marketplace: "other" } },
    },
    {
      what: "a second server of the same plugin and scope has the name",
      server: USER_SERVER,
      holder: { kind: "server", server: { ...USER_SERVER, key: "plugin_demo-srv_" } },
    },
  ] satisfies readonly { what: string; server: WantedServer; holder: NameHolder }[]) {
    test(`D-PO5-03: names an installation and no file when ${what}`, () => {
      // act
      const notice = takenNameNotice(server, holder);

      // assert
      assert.deepStrictEqual(notice, {
        kind: "server-name-taken",
        scope: server.scope,
        plugin: "demo",
        server: "plugin_demo_srv_",
        holder: "installation",
      });
    });
  }

  for (const server of [USER_SERVER, PROJECT_SERVER]) {
    for (const scope of ["user", "project"] as const) {
      for (const { what, entry } of [
        { what: "an entry of the user", entry: { requestTimeoutMs: 5000 } },
        { what: "an entry that the user turned on", entry: { disabled: false } },
        { what: "a value that is no object", entry: "off" },
        {
          what: "an entry whose marker names no plugin",
          entry: { [CLAUDE_MARKETPLACE_MARKER_KEY]: { marketplace: "mp" } },
        },
      ]) {
        test(`D-PO5-03: names the ${scope}'s file when ${what} there has the name of a server in the ${server.scope} scope`, () => {
          // act
          const notice = takenNameNotice(server, { kind: "entry", scope, entry });

          // assert
          assert.deepStrictEqual(notice, {
            kind: "server-name-taken",
            scope: server.scope,
            file: "mcp-adapter.json",
            plugin: "demo",
            server: "plugin_demo_srv_",
            holder: `${scope}-file`,
          });
        });
      }
    }
  }

  test("D-PO5-03: names no holder that it knows when only pi-mcp-adapter says that the name is taken", () => {
    // act
    const notice = takenNameNotice(USER_SERVER, { kind: "unknown" });

    // assert
    assert.deepStrictEqual(notice, {
      kind: "server-name-taken",
      scope: "user",
      plugin: "demo",
      server: "plugin_demo_srv_",
      holder: "other",
    });
  });
});
