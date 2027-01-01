import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { visibleWidth } from "@earendil-works/pi-tui";

import {
  commandHelp,
  helpRows,
  commands,
} from "../../../extensions/pi-claude-marketplace/edge/browser/command-help.ts";

describe("commandHelp", () => {
  test("lists each signature and the flags that command accepts", () => {
    // arrange
    const expected = [
      ["bootstrap", "/claude:plugin bootstrap", "none"],
      ["browse", "/claude:plugin browse", "none"],
      [
        "list",
        "/claude:plugin list [<marketplace>]",
        "--installed --available --unavailable --partial --remote --enabled --disabled --json --data-size --scope user|project",
      ],
      ["info", "/claude:plugin info <plugin>@<marketplace>", "--fetch --scope user|project"],
      [
        "search",
        "/claude:plugin search <term>...",
        "--installed --available --unavailable --partial --remote --limit <n> --scope user|project",
      ],
      [
        "install",
        "/claude:plugin install <plugin>[@<marketplace>] | <git-address>",
        "--map-model --partial --local --marketplace <source> --config KEY=VALUE --scope user|project",
      ],
      [
        "update",
        "/claude:plugin update [<plugin>@<marketplace> | @<marketplace>]",
        "--map-model --partial --local --scope user|project",
      ],
      [
        "fetch",
        "/claude:plugin fetch [<plugin>@<marketplace> | @<marketplace>]",
        "--scope user|project",
      ],
      [
        "reinstall",
        "/claude:plugin reinstall [<plugin>@<marketplace> | @<marketplace>]",
        "--keep-data --local --scope user|project",
      ],
      ["enable", "/claude:plugin enable <plugin>@<marketplace>", "--local --scope user|project"],
      [
        "disable",
        "/claude:plugin disable <plugin>@<marketplace> | --all",
        "--local --all --scope user|project",
      ],
      [
        "uninstall",
        "/claude:plugin uninstall <plugin>@<marketplace>",
        "--keep-data --prune --local --scope user|project",
      ],
      ["prune", "/claude:plugin prune", "--dry-run --scope user|project"],
      ["pending", "/claude:plugin pending", "--scope user|project"],
      ["apply", "/claude:plugin apply", "--scope user|project"],
      ["reset", "/claude:plugin reset", "--keep-data --scope user|project"],
      ["autoapply", "/claude:plugin autoapply [on|off|inherit]", "--local --scope user|project"],
      ["import", "/claude:plugin import", "--scope user|project"],
      ["reload", "/claude:plugin reload", "none"],
      [
        "marketplace add",
        "/claude:plugin marketplace add <source>",
        "--local --sparse --scope user|project",
      ],
      [
        "marketplace remove",
        "/claude:plugin marketplace remove <name>",
        "--local --scope user|project",
      ],
      ["marketplace info", "/claude:plugin marketplace info <name>", "--scope user|project"],
      ["marketplace list", "/claude:plugin marketplace list", "--scope user|project"],
      ["marketplace update", "/claude:plugin marketplace update [<name>]", "--scope user|project"],
      [
        "marketplace autoupdate",
        "/claude:plugin marketplace autoupdate [<name>]",
        "--local --scope user|project",
      ],
      [
        "marketplace noautoupdate",
        "/claude:plugin marketplace noautoupdate [<name>]",
        "--local --scope user|project",
      ],
      ["manage", "/claude:plugin manage", "none"],
      ["errors", "/claude:plugin errors", "none"],
      ["configure", "/claude:plugin configure [<plugin>@<marketplace> [KEY=VALUE ...]]", "none"],
      ["help", "/claude:plugin help [marketplace|search]", "none"],
      ["marketplace help", "/claude:plugin marketplace help", "none"],
    ];

    // act
    const pages = commands.map((command) => {
      const lines = commandHelp(command);
      return [command, lines[0], lines.filter((line) => line.startsWith("--")).join(" ") || "none"];
    });

    // assert
    assert.deepStrictEqual(pages, expected);
  });

  test("distinguishes named and unnamed marketplace updates without a scope", () => {
    // act
    const scope = commandHelp("marketplace update").at(-1);

    // assert
    assert.equal(
      scope,
      "Without --scope, refresh all marketplaces in both scopes when no name is given. When a name is given, use the Project record if present, otherwise User.",
    );
  });

  for (const verb of ["update", "reinstall"] as const) {
    test(`distinguishes the bare ${verb} from a named marketplace`, () => {
      // arrange
      const expectedScope =
        "With no target, include both scopes. For one plugin or @<marketplace>, use the Project record if present, otherwise User.";

      // act
      const scope = commandHelp(verb).at(-1);

      // assert
      assert.equal(scope, expectedScope);
    });
  }

  test("fetch includes both scopes even for a named marketplace", () => {
    // act
    const scope = commandHelp("fetch").at(-1);

    // assert
    assert.equal(scope, "Defaults to both scopes.");
  });

  test("explains option states for disabled plugins without combining read errors", () => {
    // act
    const configure = commandHelp("configure");

    // assert
    assert.deepStrictEqual(configure, [
      "/claude:plugin configure [<plugin>@<marketplace> [KEY=VALUE ...]]",
      "Installed → plugin → Configure options. Type /claude:plugin configure to browse by marketplace. The form masks secrets and keeps unchanged values. Installed and disabled rows can show {invalid options, requires config}. A missing required value after defaults means requires config. Read failures show {unreadable} alone.",
      "Takes no scope.",
    ]);
  });

  test("distinguishes filter flags from write choices and inert flags", () => {
    // act
    const install = commandHelp("install").join("\n");
    const update = commandHelp("update").join("\n");
    const search = commandHelp("search").join("\n");

    // assert
    assert.match(install, /--config KEY=VALUE\n.*Configure/u);
    assert.match(install, /--partial\nAllow unsupported components/u);
    assert.match(update, /--map-model\n.*no effect/u);
    assert.match(update, /--local\n.*group/u);
    assert.match(search, /--partial\nShow partially available plugins/u);
    assert.match(search, /--limit <n>\n.*pagination/u);
  });
});

describe("helpRows", () => {
  test("keeps keyboard groups together when they fit and wraps at the minimum width", () => {
    // act
    const wide = helpRows(120);
    const narrow = helpRows(60);

    // assert
    assert.equal(wide[0], "Navigation");
    assert.ok(wide.includes("Plugin states"));
    assert.ok(narrow.length > wide.length);
    assert.ok(narrow.every((row) => visibleWidth(row) <= 51));
    assert.equal(narrow.at(-1), "  Enter opens the flags of a command.");
  });
});
