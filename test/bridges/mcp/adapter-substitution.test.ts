import assert from "node:assert/strict";
import { test } from "node:test";

import {
  adapterSubstitution,
  type AdapterSubstitutionInput,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/adapter-substitution.ts";
import { secretFieldCommand } from "../../../extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts";
import { substituteAndInject } from "../../../extensions/pi-claude-marketplace/bridges/mcp/substitute.ts";
import {
  ownedOptions,
  ownedOptionVariableName,
  resolveOptions,
} from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

const CWD = "/work/project";

const OPTIONS = ownedOptions(
  resolveOptions(
    {
      token: { type: "string", title: "Token", description: "The token.", sensitive: true },
      team: { type: "string", title: "Team", description: "The team.", default: "core" },
    },
    { kind: "values", values: new Map([["token", "dummy-value-7"]]) },
  ),
  { id: "demo@mp", key: "demo@/marketplaces/mp", marketplace: "mp" },
);

const TEAM = ownedOptionVariableName({
  scope: "project",
  marketplace: "mp",
  plugin: "demo",
  key: "team",
});

const INPUT: AdapterSubstitutionInput = {
  scope: "project",
  marketplace: "mp",
  plugin: "demo",
  pluginRoot: "/plugins/demo",
  pluginData: "/data/demo",
  cwd: CWD,
  env: { HOST: "north", PI_CLAUDE_MARKETPLACE_OPTION_0000000000000000: "of-another-plugin" },
  options: OPTIONS,
  servers: [{ command: "node", args: ["${user_config.team}"] }],
};

for (const { scope, projectDir } of [
  { scope: "project", projectDir: CWD },
  { scope: "user", projectDir: undefined },
] as const) {
  test(`MENV-03 / AVAR-01: gives the ${scope} scope its paths, and ${projectDir ?? "no project folder"}`, () => {
    // arrange
    const input: AdapterSubstitutionInput = { ...INPUT, scope, options: undefined, servers: [] };

    // act
    const { substitution } = adapterSubstitution(input);

    // assert
    assert.deepStrictEqual(substitution, {
      pluginRoot: "/plugins/demo",
      pluginData: "/data/demo",
      projectDir,
      env: { HOST: "north" },
      options: undefined,
    });
  });
}

test("D-PG10-23: the environment holds the variable of an option, and no secret", () => {
  // act
  const { substitution } = adapterSubstitution(INPUT);

  // assert
  assert.deepStrictEqual(substitution.env, { HOST: "north", [TEAM]: "core" });
});

test("D-PO5-02: an env value with a secret becomes the command that names the user's files, the saved entry, and each part", () => {
  // arrange
  const server = {
    command: "node",
    args: ["${user_config.team}"],
    env: {
      TOKEN: "${HOST} ${PORT:-80} ${user_config.team} ${user_config.token}!",
      TEAM: "${user_config.team}",
    },
  };
  const { substitution, encoder } = adapterSubstitution({ ...INPUT, servers: [server] });
  const user = locationsFor("user", CWD);

  // act
  const { entry } = substituteAndInject(server, substitution, encoder);

  // assert
  assert.deepStrictEqual(entry, {
    command: "node",
    args: [`\${${TEAM}}`],
    env: {
      CLAUDE_PLUGIN_ROOT: "/plugins/demo",
      CLAUDE_PLUGIN_DATA: "/data/demo",
      TOKEN: secretFieldCommand({
        plugin: "demo@/marketplaces/mp",
        secretsFile: user.secretsJsonPath,
        configFile: user.baseConfigJsonPath,
        fieldClass: "plain",
        parts: [
          { kind: "variable", name: "HOST" },
          { kind: "text", text: " " },
          { kind: "variable", name: "PORT", fallback: "80" },
          { kind: "text", text: " " },
          { kind: "option", name: TEAM },
          { kind: "text", text: " " },
          { kind: "secret", key: "token" },
          { kind: "text", text: "!" },
        ],
      }),
      TEAM: `\${${TEAM}}`,
    },
  });
});
