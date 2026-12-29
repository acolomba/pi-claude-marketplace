import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, test } from "node:test";

import {
  inactiveOverrideFields,
  oauthAnswer,
  restoredOverride,
  stampServers,
  userCarriedFields,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts";
import { secretFieldCommand } from "../../../extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts";
import { adapterFieldEncoder } from "../../../extensions/pi-claude-marketplace/bridges/mcp/substitute.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { McpSubstitutionContext } from "../../../extensions/pi-claude-marketplace/bridges/mcp/substitute.ts";

// pi-mcp-adapter@7.0.1 types.ts:438-531 (ServerEntry), dist.shasum f4805933bce4c6d2bd732b146a320780e91ed9b8
// The members in declaration order. Refresh this list from the new floor's
// types.ts whenever package.json moves the pi-mcp-adapter floor.
const SERVER_ENTRY_KEYS = [
  "description",
  "command",
  "args",
  "socket",
  "env",
  "inheritEnv",
  "cwd",
  "url",
  "caFile",
  "headers",
  "requestHeadersCommand",
  "auth",
  "bearerToken",
  "bearerTokenEnv",
  "bearerTokenStore",
  "oauth",
  "lifecycle",
  "idleTimeout",
  "requestTimeoutMs",
  "exposeResources",
  "directTools",
  "toolPrefix",
  "includeTools",
  "excludeTools",
  "searchKeywords",
  "approveTools",
  "openUi",
  "appendStructuredContent",
  "roots",
  "debug",
  "trace",
  "httpTransport",
  "pluginDataDir",
  "literalEnv",
  "protocolVersion",
  "tasks",
  "disabled",
] as const;

// pi-mcp-adapter@7.0.1 types.ts:397-422 (OAuthConfig), dist.shasum f4805933bce4c6d2bd732b146a320780e91ed9b8
// The members in declaration order. Refresh this list with SERVER_ENTRY_KEYS.
const OAUTH_CONFIG_KEYS = [
  "grantType",
  "clientId",
  "clientSecret",
  "clientMetadataUrl",
  "scope",
  "authorizationParams",
  "redirectUri",
  "clientName",
  "clientUri",
  "logoUri",
  "authServerMetadataUrl",
  "skipIssuerMetadataValidation",
] as const;

// AFILE-06 / D-CF1-14 / D-PG9-05: the user's fields a re-stage keeps, written
// independently of the production set.
const CARRIED_KEYS: readonly string[] = [
  "disabled",
  "approveTools",
  "includeTools",
  "excludeTools",
  "lifecycle",
  "idleTimeout",
  "requestTimeoutMs",
  "debug",
  "searchKeywords",
  "openUi",
  "trace",
  "appendStructuredContent",
  "roots",
  "protocolVersion",
  "tasks",
  "exposeResources",
  "caFile",
];

// D-PG9-05: the four fields the closed table never writes, at values a user
// could write.
const USER_ADAPTER_FIELDS = {
  protocolVersion: "auto",
  tasks: true,
  exposeResources: false,
  caFile: "/etc/pki/user/ca-bundle.pem",
};

const MARKER = { plugin: "acme", marketplace: "catalog" };
const STDIO_DEFAULT = { requestTimeoutMs: 1800000, lifecycle: "lazy-keep-alive", openUi: false };
const REMOTE_DEFAULT = { requestTimeoutMs: 300000, openUi: false };
const STDIO_MARKER = { ...MARKER, defaultFields: STDIO_DEFAULT };
const REMOTE_MARKER = { ...MARKER, defaultFields: REMOTE_DEFAULT };

const PROJECT_CONTEXT: McpSubstitutionContext = {
  pluginRoot: "/plugin/root",
  pluginData: "/plugin/data",
  projectDir: "/project/root",
  env: {},
  options: undefined,
};

/** The writer of a value that names a secret, which no entry here does. */
const noSecretField = (): string => assert.fail("no value here names a secret");

// The adapter's encoder for a plugin that declares no options.
const ADAPTER_ENCODER = adapterFieldEncoder(new Map(), noSecretField);

// D-PG10-20: the full option shape, for the options a remote entry names.
const REMOTE_OPTIONS = resolveOptions({
  host: { type: "string", title: "Host", description: "The host.", default: "acme.example" },
  url: { type: "string", title: "Url", description: "The url.", default: "https://acme.example" },
  team: { type: "string", title: "Team", description: "The team.", default: "core" },
});

const OWNED_HOST = "PI_CLAUDE_MARKETPLACE_OPTION_1111111111111111";

const OWNED_URL = "PI_CLAUDE_MARKETPLACE_OPTION_2222222222222222";

const OWNED_TEAM = "PI_CLAUDE_MARKETPLACE_OPTION_3333333333333333";

// The adapter's encoder for the plugin that declares `REMOTE_OPTIONS`.
const REMOTE_OPTIONS_ENCODER = adapterFieldEncoder(
  new Map([
    ["host", OWNED_HOST],
    ["url", OWNED_URL],
    ["team", OWNED_TEAM],
  ]),
  noSecretField,
);

/**
 * The context of a stage whose environment holds each option variable with
 * the text Pi's process holds, as the stage overlays it (D-PG10-23).
 */
function overlaidContext(env: Readonly<Record<string, string>>): McpSubstitutionContext {
  return { ...PROJECT_CONTEXT, env, options: REMOTE_OPTIONS };
}

// ANAME-01 / ANAME-04: the fields every stamped entry carries by default.
const OWNED = { directTools: "search", toolPrefix: "mcp" };

const INJECTED_ENV = {
  CLAUDE_PLUGIN_ROOT: "/plugin/root",
  CLAUDE_PLUGIN_DATA: "/plugin/data",
};

/** An entry holding every ServerEntry key at `<prefix>-<key>`, with an object-valued env. */
function fullEntry(prefix: string): Record<string, unknown> {
  return Object.fromEntries(
    SERVER_ENTRY_KEYS.map((key) => [
      key,
      key === "env" ? { [`${prefix.toUpperCase()}_ENV`]: `${prefix}-env` } : `${prefix}-${key}`,
    ]),
  );
}

interface OAuthHeaderRow {
  readonly title: string;
  readonly headers: Readonly<Record<string, unknown>>;
  readonly env: Readonly<Record<string, string>>;
  readonly expectedEntry: Readonly<Record<string, unknown>>;
}

// D-08-04: pi-mcp-adapter's OAuth mode refuses a header value that is empty
// after trimming or that names an unset or empty variable, so such an entry
// keeps connecting without OAuth.
const OAUTH_HEADER_ROWS: readonly OAuthHeaderRow[] = [
  {
    title: "a literal header value keeps auth",
    headers: { "X-Team": "core" },
    env: {},
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Team": "core" },
      auth: "oauth",
    },
  },
  {
    title: "a reference to a set variable keeps auth",
    headers: { "X-Id": "${PI_CM_SET}" },
    env: { PI_CM_SET: "1" },
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Id": "${PI_CM_SET}" },
      auth: "oauth",
    },
  },
  {
    title: "a reference to an unset variable drops auth",
    headers: { "X-Team": "core", "X-Org": "${PI_CM_UNSET}" },
    env: {},
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Team": "core", "X-Org": "${PI_CM_UNSET}" },
    },
  },
  {
    title: "text beside a reference to an unset variable drops auth",
    headers: { "X-Org": "org ${PI_CM_UNSET}" },
    env: {},
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Org": "org ${PI_CM_UNSET}" },
    },
  },
  {
    title: "a withheld credential written empty drops auth",
    headers: { "X-Key": "${ANTHROPIC_API_KEY}" },
    env: { ANTHROPIC_API_KEY: "api-key-value" },
    expectedEntry: { url: "https://mcp.example.test", headers: { "X-Key": "" } },
  },
  {
    title: "the split token after a set reference drops auth",
    headers: { "X-Id": "${PI_CM_SET}_eu" },
    env: { PI_CM_SET: "1" },
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Id": "${PI_CM_SET}{env:PI_CLAUDE_MARKETPLACE_EMPTY}_eu" },
    },
  },
  {
    title: "the split token drops auth even when the staging environment sets its variable",
    headers: { "X-Id": "${PI_CM_SET}_eu" },
    env: { PI_CM_SET: "1", PI_CLAUDE_MARKETPLACE_EMPTY: "x" },
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Id": "${PI_CM_SET}{env:PI_CLAUDE_MARKETPLACE_EMPTY}_eu" },
    },
  },
  {
    title: "a reference with a default and its variable unset keeps auth",
    headers: { "X-Team": "${PI_CM_TEAM:-acme}" },
    env: {},
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Team": "${PI_CM_TEAM:-acme}" },
      auth: "oauth",
    },
  },
  {
    title: "a reference with a default and its variable set to empty drops auth",
    headers: { "X-Team": "${PI_CM_TEAM:-acme}" },
    env: { PI_CM_TEAM: "" },
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Team": "${PI_CM_TEAM:-acme}" },
    },
  },
  {
    title: "a reference with a default and its variable set keeps auth",
    headers: { "X-Team": "${PI_CM_TEAM:-acme}" },
    env: { PI_CM_TEAM: "t" },
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Team": "${PI_CM_TEAM:-acme}" },
      auth: "oauth",
    },
  },
  {
    title: "a reference with an empty default and its variable unset drops auth",
    headers: { "X-Team": "${PI_CM_TEAM:-}" },
    env: {},
    expectedEntry: { url: "https://mcp.example.test", headers: { "X-Team": "${PI_CM_TEAM:-}" } },
  },
  {
    title: "a reference with a blank default and its variable unset drops auth",
    headers: { "X-Team": "${PI_CM_TEAM:-  }" },
    env: {},
    expectedEntry: { url: "https://mcp.example.test", headers: { "X-Team": "${PI_CM_TEAM:-  }" } },
  },
  {
    title: "text beside a reference with an empty default and its variable unset keeps auth",
    headers: { "X-Team": "team ${PI_CM_TEAM:-}" },
    env: {},
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Team": "team ${PI_CM_TEAM:-}" },
      auth: "oauth",
    },
  },
  {
    title: "a blank literal header value drops auth",
    headers: { "X-Team": "  " },
    env: {},
    expectedEntry: { url: "https://mcp.example.test", headers: { "X-Team": "  " } },
  },
  {
    title: "a reference to a variable that holds only spaces drops auth",
    headers: { "X-Team": "${PI_CM_TEAM}" },
    env: { PI_CM_TEAM: "  " },
    expectedEntry: { url: "https://mcp.example.test", headers: { "X-Team": "${PI_CM_TEAM}" } },
  },
  {
    title: "text beside a reference to a variable that holds only spaces keeps auth",
    headers: { "X-Team": "team ${PI_CM_TEAM}" },
    env: { PI_CM_TEAM: "  " },
    expectedEntry: {
      url: "https://mcp.example.test",
      headers: { "X-Team": "team ${PI_CM_TEAM}" },
      auth: "oauth",
    },
  },
  {
    title: "a header value that is not a string drops auth",
    headers: { "X-Port": 8080 },
    env: {},
    expectedEntry: { url: "https://mcp.example.test", headers: { "X-Port": 8080 } },
  },
];

describe("stampServers", () => {
  test("translates the plugin entry and appends the marker when no previous entry exists", () => {
    // arrange
    const servers = {
      local: { command: "${CLAUDE_PLUGIN_ROOT}/bin/server", args: ["${CLAUDE_PROJECT_DIR}"] },
    };

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        local: {
          command: "/plugin/root/bin/server",
          args: ["/project/root"],
          env: INJECTED_ENV,
          ...OWNED,
          ...STDIO_DEFAULT,
          _piClaudeMarketplace: STDIO_MARKER,
        },
      }),
    );
    assert.deepStrictEqual(stamping.warnings, []);
    assert.deepStrictEqual(
      stamping.variableReports,
      new Map([["local", { missing: [], blanked: [] }]]),
    );
  });

  test("AVAR-02: reports each server's unset variables keyed by server in declared order", () => {
    // arrange
    const servers = {
      remote: { type: "http", url: "https://mcp.example.test/${PI_CM_SITE}" },
      local: { command: "server", args: ["${PI_CM_LEVEL}", "${PI_CM_TOKEN}"] },
      scalar: 42,
    };
    const substitution: McpSubstitutionContext = {
      ...PROJECT_CONTEXT,
      env: { PI_CM_TOKEN: "token-value" },
    };

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(
      [...stamping.variableReports],
      [
        ["remote", { missing: ["PI_CM_SITE"], blanked: [] }],
        ["local", { missing: ["PI_CM_LEVEL"], blanked: [] }],
        ["scalar", { missing: [], blanked: [] }],
      ],
    );
    assert.deepStrictEqual(stamping.stamped, {
      remote: {
        url: "https://mcp.example.test/${PI_CM_SITE}",
        ...OWNED,
        ...REMOTE_DEFAULT,
        _piClaudeMarketplace: REMOTE_MARKER,
      },
      local: {
        command: "server",
        args: ["${PI_CM_LEVEL}", "${PI_CM_TOKEN}"],
        env: INJECTED_ENV,
        ...OWNED,
        ...STDIO_DEFAULT,
        _piClaudeMarketplace: STDIO_MARKER,
      },
      scalar: { ...OWNED, _piClaudeMarketplace: MARKER },
    });
  });

  test("AFILE-06: a previous entry holding no carried field adds nothing", () => {
    // arrange
    const previous = { server: { url: "https://old.example/mcp", headers: { token: "old" } } };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        url: "https://new.example/mcp",
        ...OWNED,
        ...REMOTE_DEFAULT,
        _piClaudeMarketplace: REMOTE_MARKER,
      },
    });
  });

  test("AFILE-06: the previous disabled and lifecycle carry onto the new entry", () => {
    // arrange
    const previous = {
      server: { url: "https://old.example/mcp", disabled: true, lifecycle: "eager" },
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        url: "https://new.example/mcp",
        ...OWNED,
        disabled: true,
        lifecycle: "eager",
        ...REMOTE_DEFAULT,
        _piClaudeMarketplace: REMOTE_MARKER,
      },
    });
  });

  test("AFILE-06: an explicit disabled false is carried like true", () => {
    // arrange
    const previous = { server: { url: "https://old.example/mcp", disabled: false } };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        url: "https://new.example/mcp",
        disabled: false,
        ...OWNED,
        ...REMOTE_DEFAULT,
        _piClaudeMarketplace: REMOTE_MARKER,
      },
    });
  });

  test("AFILE-06: a field the previous entry only inherits is not carried", () => {
    // arrange
    const inherited: Record<string, unknown> = Object.create({ disabled: true }) as Record<
      string,
      unknown
    >;

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: inherited },
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        url: "https://new.example/mcp",
        ...OWNED,
        ...REMOTE_DEFAULT,
        _piClaudeMarketplace: REMOTE_MARKER,
      },
    });
  });

  test("AFILE-06: orders the translated fields, then the owned fields, then the carried fields in set order, then the marker, and the plugin's timeout wins", () => {
    // arrange
    const previous = {
      server: {
        searchKeywords: ["old"],
        requestTimeoutMs: 9000,
        lifecycle: "eager",
        disabled: true,
        cwd: "/old",
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp", timeout: 5000 } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          url: "https://new.example/mcp",
          requestTimeoutMs: 5000,
          ...OWNED,
          disabled: true,
          lifecycle: "eager",
          searchKeywords: ["old"],
          openUi: false,
          _piClaudeMarketplace: {
            ...MARKER,
            pluginSetFields: ["requestTimeoutMs"],
            defaultFields: { openUi: false },
          },
        },
      }),
    );
  });

  test("ANAME-07: the plugin's timeout replaces a carried requestTimeoutMs while disabled carries", () => {
    // arrange
    const previous = {
      server: { url: "https://old.example/mcp", requestTimeoutMs: 5000, disabled: true },
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp", timeout: 120000 } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          url: "https://new.example/mcp",
          requestTimeoutMs: 120000,
          ...OWNED,
          disabled: true,
          openUi: false,
          _piClaudeMarketplace: {
            ...MARKER,
            pluginSetFields: ["requestTimeoutMs"],
            defaultFields: { openUi: false },
          },
        },
      }),
    );
  });

  test("ANAME-07: a timeout the previous marker lists as plugin-set does not survive a version without one", () => {
    // arrange
    const previous = {
      server: {
        url: "https://old.example/mcp",
        requestTimeoutMs: 120000,
        disabled: true,
        _piClaudeMarketplace: { ...MARKER, pluginSetFields: ["requestTimeoutMs"] },
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          url: "https://new.example/mcp",
          ...OWNED,
          disabled: true,
          ...REMOTE_DEFAULT,
          _piClaudeMarketplace: REMOTE_MARKER,
        },
      }),
    );
  });

  test("ANAME-07: the kept override's own timeout applies again once the plugin drops its timeout", () => {
    // arrange
    const keptOverride = { requestTimeoutMs: 5000, disabled: true };
    const previous = {
      server: {
        url: "https://old.example/mcp",
        requestTimeoutMs: 120000,
        disabled: true,
        _piClaudeMarketplace: {
          ...MARKER,
          pluginSetFields: ["requestTimeoutMs"],
          keptOverride,
        },
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: { server: keptOverride },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          url: "https://new.example/mcp",
          ...OWNED,
          disabled: true,
          requestTimeoutMs: 5000,
          openUi: false,
          _piClaudeMarketplace: { ...MARKER, defaultFields: { openUi: false }, keptOverride },
        },
      }),
    );
  });

  test("ANAME-07: a user requestTimeoutMs no marker lists carries when the plugin sets no timeout", () => {
    // arrange
    const previous = {
      server: {
        url: "https://old.example/mcp",
        requestTimeoutMs: 5000,
        _piClaudeMarketplace: MARKER,
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          url: "https://new.example/mcp",
          ...OWNED,
          requestTimeoutMs: 5000,
          openUi: false,
          _piClaudeMarketplace: { ...MARKER, defaultFields: { openUi: false } },
        },
      }),
    );
  });

  test("D-PG1-13 / D-PG9-03: recomputes the recorded stdio defaults when the server becomes remote, so the lifecycle is gone", () => {
    // arrange
    const previous = {
      server: {
        command: "old-command",
        ...STDIO_DEFAULT,
        _piClaudeMarketplace: STDIO_MARKER,
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        url: "https://new.example/mcp",
        ...OWNED,
        ...REMOTE_DEFAULT,
        _piClaudeMarketplace: REMOTE_MARKER,
      },
    });
  });

  test("D-PG1-13: carries a user value that differs from the recorded default", () => {
    // arrange
    const previous = {
      server: {
        command: "old-command",
        requestTimeoutMs: 7000,
        _piClaudeMarketplace: STDIO_MARKER,
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://new.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        url: "https://new.example/mcp",
        ...OWNED,
        requestTimeoutMs: 7000,
        openUi: false,
        _piClaudeMarketplace: { ...MARKER, defaultFields: { openUi: false } },
      },
    });
  });

  test("D-PG1-13: restores a default when the previous entry lacks its recorded field", () => {
    // arrange
    const previous = {
      server: { command: "old-command", _piClaudeMarketplace: STDIO_MARKER },
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "new-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        command: "new-command",
        env: INJECTED_ENV,
        ...OWNED,
        ...STDIO_DEFAULT,
        _piClaudeMarketplace: STDIO_MARKER,
      },
    });
  });

  test("D-PG1-13: a plugin timeout replaces a recorded default without retaining it", () => {
    // arrange
    const previous = {
      server: { command: "old-command", ...STDIO_DEFAULT, _piClaudeMarketplace: STDIO_MARKER },
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "new-command", timeout: 2500 } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        command: "new-command",
        env: INJECTED_ENV,
        requestTimeoutMs: 2500,
        ...OWNED,
        lifecycle: "lazy-keep-alive",
        openUi: false,
        _piClaudeMarketplace: {
          ...MARKER,
          pluginSetFields: ["requestTimeoutMs"],
          defaultFields: { lifecycle: "lazy-keep-alive", openUi: false },
        },
      },
    });
  });

  test("D-PG1-11: an unknown server type receives no adapter timeout default", () => {
    // arrange
    const servers = { server: { type: "unknown", url: "https://new.example/mcp" } };

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: { ...OWNED, _piClaudeMarketplace: MARKER },
    });
  });

  test("D-PG1-13: restaging an unchanged server writes the same entry bytes", () => {
    // arrange
    const input = {
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
    };
    const first = stampServers(input);

    // act
    const second = stampServers({ ...input, previous: first.stamped });

    // assert
    assert.strictEqual(JSON.stringify(second.stamped), JSON.stringify(first.stamped));
  });

  test("D-PG9-02 / D-PG9-07: a fresh http entry ends with the timeout and openUi defaults and a marker recording both, with no lifecycle", () => {
    // arrange
    const servers = { server: { type: "http", url: "https://acme.example/mcp" } };

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      '{"server":{"url":"https://acme.example/mcp","directTools":"search","toolPrefix":"mcp","requestTimeoutMs":300000,"openUi":false,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","defaultFields":{"requestTimeoutMs":300000,"openUi":false}}}}',
    );
  });

  test("D-PG9-03: the user's lifecycle and openUi carry in carried-set order and are not recorded, while the timeout default is computed again", () => {
    // arrange
    const previous = {
      server: {
        command: "old-command",
        requestTimeoutMs: 1800000,
        openUi: true,
        lifecycle: "lazy",
        _piClaudeMarketplace: { ...MARKER, defaultFields: { requestTimeoutMs: 1800000 } },
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      '{"server":{"command":"plugin-command","env":{"CLAUDE_PLUGIN_ROOT":"/plugin/root","CLAUDE_PLUGIN_DATA":"/plugin/data"},"directTools":"search","toolPrefix":"mcp","lifecycle":"lazy","openUi":true,"requestTimeoutMs":1800000,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","defaultFields":{"requestTimeoutMs":1800000}}}}',
    );
  });

  test("D-PG9-03: a previous lifecycle equal to its recorded default is computed again in the default position", () => {
    // arrange
    const previous = {
      server: {
        command: "old-command",
        lifecycle: "lazy-keep-alive",
        _piClaudeMarketplace: { ...MARKER, defaultFields: { lifecycle: "lazy-keep-alive" } },
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          command: "plugin-command",
          env: INJECTED_ENV,
          ...OWNED,
          ...STDIO_DEFAULT,
          _piClaudeMarketplace: STDIO_MARKER,
        },
      }),
    );
  });

  test("D-PG9-15: a user idleTimeout on a stdio entry stands for its lifecycle, so only the timeout default is written", () => {
    // arrange
    const previous = { command: "old-command", idleTimeout: 5, _piClaudeMarketplace: MARKER };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: previous },
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      '{"server":{"command":"plugin-command","env":{"CLAUDE_PLUGIN_ROOT":"/plugin/root","CLAUDE_PLUGIN_DATA":"/plugin/data"},"directTools":"search","toolPrefix":"mcp","idleTimeout":5,"requestTimeoutMs":1800000,"openUi":false,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","defaultFields":{"requestTimeoutMs":1800000,"openUi":false}}}}',
    );
  });

  // D-PG9-15: pi-mcp-adapter registers each of these in place of the global idle time.
  for (const [value, idleTimeout] of [
    ["zero", 0],
    ["a negative number", -5],
    ["a numeric string", "5"],
  ] as const) {
    test(`D-PG9-15: a user idleTimeout of ${value} stands for the lifecycle`, () => {
      // arrange
      const previous = { command: "old-command", idleTimeout, _piClaudeMarketplace: MARKER };

      // act
      const stamping = stampServers({
        servers: { server: { command: "plugin-command" } },
        pluginName: "acme",
        marketplaceName: "catalog",
        substitution: PROJECT_CONTEXT,
        encoder: ADAPTER_ENCODER,
        previous: { server: previous },
        keptOverrides: {},
      });

      // assert
      assert.deepStrictEqual(stamping.stamped, {
        server: {
          command: "plugin-command",
          env: INJECTED_ENV,
          ...OWNED,
          idleTimeout,
          requestTimeoutMs: 1800000,
          openUi: false,
          _piClaudeMarketplace: {
            ...MARKER,
            defaultFields: { requestTimeoutMs: 1800000, openUi: false },
          },
        },
      });
    });
  }

  test("D-PG9-15: a user idleTimeout of null keeps the lifecycle default", () => {
    // arrange
    const previous = { command: "old-command", idleTimeout: null, _piClaudeMarketplace: MARKER };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: previous },
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        command: "plugin-command",
        env: INJECTED_ENV,
        ...OWNED,
        idleTimeout: null,
        ...STDIO_DEFAULT,
        _piClaudeMarketplace: STDIO_MARKER,
      },
    });
  });

  test("D-PG9-15: a recorded lifecycle default goes once the user sets an idleTimeout", () => {
    // arrange
    const previous = {
      command: "old-command",
      idleTimeout: 5,
      ...STDIO_DEFAULT,
      _piClaudeMarketplace: STDIO_MARKER,
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: previous },
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        command: "plugin-command",
        env: INJECTED_ENV,
        ...OWNED,
        idleTimeout: 5,
        ...{ requestTimeoutMs: 1800000, openUi: false },
        _piClaudeMarketplace: {
          ...MARKER,
          defaultFields: { requestTimeoutMs: 1800000, openUi: false },
        },
      },
    });
  });

  test("D-PG9-03: a recorded default of another type than the entry value leaves the value the user's", () => {
    // arrange
    const previous = {
      server: {
        command: "old-command",
        requestTimeoutMs: 1800000,
        _piClaudeMarketplace: { ...MARKER, defaultFields: { requestTimeoutMs: "1800000" } },
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous,
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          command: "plugin-command",
          env: INJECTED_ENV,
          ...OWNED,
          requestTimeoutMs: 1800000,
          lifecycle: "lazy-keep-alive",
          openUi: false,
          _piClaudeMarketplace: {
            ...MARKER,
            defaultFields: { lifecycle: "lazy-keep-alive", openUi: false },
          },
        },
      }),
    );
  });

  test("reports a non-object entry and a malformed stdio env as ordered warnings", () => {
    // arrange
    const servers = {
      malformedEnv: { command: "node", env: ["invalid"] },
      urlWithScalarEnv: { type: "http", url: "https://mcp.example.test", env: "opaque" },
      scalar: "invalid",
      nil: null,
    };

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.warnings, [
      'mcp server "malformedEnv": declared env is not an object; it was ignored (injected defaults only)',
      'mcp server "scalar": entry is not an object; staged as an empty entry',
      'mcp server "nil": entry is not an object; staged as an empty entry',
    ]);
    assert.deepStrictEqual(stamping.stamped, {
      malformedEnv: {
        command: "node",
        env: INJECTED_ENV,
        ...OWNED,
        ...STDIO_DEFAULT,
        _piClaudeMarketplace: STDIO_MARKER,
      },
      urlWithScalarEnv: {
        url: "https://mcp.example.test",
        ...OWNED,
        ...REMOTE_DEFAULT,
        _piClaudeMarketplace: REMOTE_MARKER,
      },
      scalar: { ...OWNED, _piClaudeMarketplace: MARKER },
      nil: { ...OWNED, _piClaudeMarketplace: MARKER },
    });
  });

  test("omits project substitution and injection when the context has no project dir", () => {
    // arrange
    const substitution: McpSubstitutionContext = {
      pluginRoot: "/plugin/root",
      pluginData: "/plugin/data",
      projectDir: undefined,
      env: {},
      options: undefined,
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "${CLAUDE_PROJECT_DIR}/server" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        command: "${CLAUDE_PROJECT_DIR}/server",
        env: { CLAUDE_PLUGIN_ROOT: "/plugin/root", CLAUDE_PLUGIN_DATA: "/plugin/data" },
        ...OWNED,
        ...STDIO_DEFAULT,
        _piClaudeMarketplace: STDIO_MARKER,
      },
    });
  });

  test("AFILE-06: of every ServerEntry key, only the carried keys take their previous values and the plugin's adapter-only values are dropped", () => {
    // arrange
    // ANAME-07: the plugin's string `args` is not an array, so the closed
    // table keeps only its `command` and object `env`. D-PG9-14: a stdio
    // entry holds no caFile.
    const expectedEntry = {
      command: "plugin-command",
      env: { ...INJECTED_ENV, PLUGIN_ENV: "plugin-env" },
      ...OWNED,
      ...Object.fromEntries(
        CARRIED_KEYS.filter((key) => key !== "caFile").map((key) => [key, `previous-${key}`]),
      ),
      _piClaudeMarketplace: MARKER,
    };

    // act
    const stamping = stampServers({
      servers: { server: fullEntry("plugin") },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: fullEntry("previous") },
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(JSON.stringify(stamping.stamped), JSON.stringify({ server: expectedEntry }));
  });

  test("D-08-01: a restage keeps the user's openUi and trace after the other carried fields", () => {
    // arrange
    const previous = {
      command: "old-command",
      trace: false,
      openUi: true,
      disabled: true,
      _piClaudeMarketplace: MARKER,
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: previous },
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      '{"server":{"command":"plugin-command","env":{"CLAUDE_PLUGIN_ROOT":"/plugin/root","CLAUDE_PLUGIN_DATA":"/plugin/data"},"directTools":"search","toolPrefix":"mcp","disabled":true,"openUi":true,"trace":false,"requestTimeoutMs":1800000,"lifecycle":"lazy-keep-alive","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","defaultFields":{"requestTimeoutMs":1800000,"lifecycle":"lazy-keep-alive"}}}}',
    );
  });

  test("AFILE-06: a previous entry's credentials, env and owned fields never reach a command-only entry", () => {
    // arrange
    const servers = { server: { command: "plugin-command" } };

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: fullEntry("previous") },
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        command: "plugin-command",
        env: {
          CLAUDE_PLUGIN_ROOT: "/plugin/root",
          CLAUDE_PLUGIN_DATA: "/plugin/data",
        },
        ...OWNED,
        disabled: "previous-disabled",
        approveTools: "previous-approveTools",
        includeTools: "previous-includeTools",
        excludeTools: "previous-excludeTools",
        lifecycle: "previous-lifecycle",
        idleTimeout: "previous-idleTimeout",
        requestTimeoutMs: "previous-requestTimeoutMs",
        debug: "previous-debug",
        searchKeywords: "previous-searchKeywords",
        openUi: "previous-openUi",
        trace: "previous-trace",
        appendStructuredContent: "previous-appendStructuredContent",
        roots: "previous-roots",
        protocolVersion: "previous-protocolVersion",
        tasks: "previous-tasks",
        exposeResources: "previous-exposeResources",
        _piClaudeMarketplace: MARKER,
      },
    });
  });

  test("D-CF1-14: a restage keeps the user's appendStructuredContent and roots", () => {
    // arrange
    const previous = {
      command: "old-command",
      roots: false,
      appendStructuredContent: true,
      _piClaudeMarketplace: MARKER,
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: previous },
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        command: "plugin-command",
        env: INJECTED_ENV,
        ...OWNED,
        appendStructuredContent: true,
        roots: false,
        ...STDIO_DEFAULT,
        _piClaudeMarketplace: STDIO_MARKER,
      },
    });
  });

  test("D-PG9-05: a restage keeps the user's protocolVersion, tasks, exposeResources, and caFile after roots and records none of them", () => {
    // arrange
    const previous = {
      url: "https://acme.example/v1/mcp",
      caFile: "/etc/pki/user/ca-bundle.pem",
      exposeResources: false,
      tasks: true,
      protocolVersion: "auto",
      roots: false,
      _piClaudeMarketplace: REMOTE_MARKER,
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://acme.example/v2/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: previous },
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      '{"server":{"url":"https://acme.example/v2/mcp","directTools":"search","toolPrefix":"mcp","roots":false,"protocolVersion":"auto","tasks":true,"exposeResources":false,"caFile":"/etc/pki/user/ca-bundle.pem","requestTimeoutMs":300000,"openUi":false,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","defaultFields":{"requestTimeoutMs":300000,"openUi":false}}}}',
    );
  });

  // D-PG9-14: each plugin entry a previous https entry's caFile cannot apply to.
  for (const [change, server, reason] of [
    ["a stdio server", { command: "plugin-command" }, "not-https"],
    ["a plain http server", { type: "http", url: "http://acme.example/mcp" }, "not-https"],
    [
      "an https server at another origin",
      { type: "http", url: "https://other.example/mcp" },
      "origin-changed",
    ],
  ] as const) {
    test(`D-PG9-14: an update that makes the server ${change} leaves the user's caFile out and reports it`, () => {
      // arrange
      const previous = {
        url: "https://acme.example/v1/mcp",
        caFile: "/etc/pki/user/ca-bundle.pem",
        tasks: true,
        _piClaudeMarketplace: REMOTE_MARKER,
      };

      // act
      const stamping = stampServers({
        servers: { server },
        pluginName: "acme",
        marketplaceName: "catalog",
        substitution: PROJECT_CONTEXT,
        encoder: ADAPTER_ENCODER,
        previous: { server: previous },
        keptOverrides: {},
      });

      // assert
      assert.deepStrictEqual(
        {
          caFile: Object.hasOwn(stamping.stamped.server as object, "caFile"),
          tasks: (stamping.stamped.server as Record<string, unknown>).tasks,
          caFileRemoved: stamping.caFileRemoved,
        },
        { caFile: false, tasks: true, caFileRemoved: [{ server: "server", reason }] },
      );
    });
  }

  test("D-PG9-14: a caFile survives a url change at the same https origin, whatever the case of the origin", () => {
    // arrange
    const previous = {
      url: "HTTPS://Acme.Example/v1/mcp",
      caFile: "/etc/pki/user/ca-bundle.pem",
      _piClaudeMarketplace: REMOTE_MARKER,
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://acme.example/v2/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: previous },
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(
      { stamped: JSON.stringify(stamping.stamped), caFileRemoved: stamping.caFileRemoved },
      {
        stamped:
          '{"server":{"url":"https://acme.example/v2/mcp","directTools":"search","toolPrefix":"mcp","caFile":"/etc/pki/user/ca-bundle.pem","requestTimeoutMs":300000,"openUi":false,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","defaultFields":{"requestTimeoutMs":300000,"openUi":false}}}}',
        caFileRemoved: [],
      },
    );
  });

  // D-PG9-14: url pairs at one `URL.origin` once each url is read as
  // pi-mcp-adapter reads it, and pairs whose url text is unchanged.
  for (const [pair, previousUrl, url, env] of [
    ["an explicit default port", "https://acme.example/mcp", "https://acme.example:443/mcp", {}],
    ["userinfo", "https://acme.example/mcp", "https://user@acme.example/mcp", {}],
    ["a punycode host", "https://bücher.example/mcp", "https://xn--bcher-kva.example/mcp", {}],
    ["a leading space", "https://acme.example/mcp", " https://acme.example/mcp", {}],
    [
      "a variable scheme and host",
      "${ACME_BASE}/v1/mcp",
      "${ACME_BASE}/v2/mcp",
      { ACME_BASE: "https://acme.example" },
    ],
    [
      "a default for an unset variable",
      "${ACME_BASE:-https://acme.example}/v1/mcp",
      "https://acme.example/v2/mcp",
      {},
    ],
    [
      "the split token",
      "https://acme.example/v1/mcp",
      "https://acme.example/{env:PI_CLAUDE_MARKETPLACE_EMPTY}v2/mcp",
      {},
    ],
    ["an unchanged url that names an unset variable", "${ACME_BASE}/mcp", "${ACME_BASE}/mcp", {}],
    [
      "an unchanged url with an upper-case https scheme that names an unset variable",
      "HTTPS://${ACME_HOST}/mcp",
      "HTTPS://${ACME_HOST}/mcp",
      {},
    ],
    [
      "an unchanged url that does not parse",
      "https://acme example/mcp",
      "https://acme example/mcp",
      {},
    ],
  ] as const) {
    test(`D-PG9-14: a caFile survives an update across ${pair}`, () => {
      // arrange
      const previous = {
        url: previousUrl,
        caFile: "/etc/pki/user/ca-bundle.pem",
        _piClaudeMarketplace: REMOTE_MARKER,
      };

      // act
      const stamping = stampServers({
        servers: { server: { type: "http", url } },
        pluginName: "acme",
        marketplaceName: "catalog",
        substitution: { ...PROJECT_CONTEXT, env },
        encoder: ADAPTER_ENCODER,
        previous: { server: previous },
        keptOverrides: {},
      });

      // assert
      assert.deepStrictEqual(
        {
          caFile: (stamping.stamped.server as Record<string, unknown>).caFile,
          caFileRemoved: stamping.caFileRemoved,
        },
        { caFile: "/etc/pki/user/ca-bundle.pem", caFileRemoved: [] },
      );
    });
  }

  // D-PG9-14: url pairs pi-mcp-adapter reads at two origins, or whose
  // changed url it cannot read yet.
  for (const [pair, previousUrl, url, env, reason] of [
    [
      "variable names that differ only in case",
      "https://${ACME_HOST}/mcp",
      "https://${acme_host}/mcp",
      { ACME_HOST: "acme.example", acme_host: "other.example" },
      "origin-changed",
    ],
    [
      "a changed url that names an unset variable",
      "https://${ACME_HOST}/v1/mcp",
      "https://${ACME_HOST}/v2/mcp",
      {},
      "url-unresolved",
    ],
    [
      "a variable whose value names an unset variable",
      "https://acme.example/mcp",
      "${ACME_BASE}/mcp",
      { ACME_BASE: "https://$env:ACME_UNSET{env:ACME_UNSET}other.example" },
      "origin-changed",
    ],
    [
      "a changed url that does not parse",
      "https://acme.example/mcp",
      "https://acme example/mcp",
      {},
      "url-unresolved",
    ],
    [
      "a plain http url that names an unset variable",
      "https://acme.example/mcp",
      "http://${ACME_HOST}/mcp",
      {},
      "not-https",
    ],
    [
      "a variable that resolves to plain http",
      "${ACME_BASE}/mcp",
      "${ACME_BASE}/mcp",
      { ACME_BASE: "http://acme.example" },
      "not-https",
    ],
  ] as const) {
    test(`D-PG9-14: an update across ${pair} leaves the user's caFile out and reports it`, () => {
      // arrange
      const previous = {
        url: previousUrl,
        caFile: "/etc/pki/user/ca-bundle.pem",
        _piClaudeMarketplace: REMOTE_MARKER,
      };

      // act
      const stamping = stampServers({
        servers: { server: { type: "http", url } },
        pluginName: "acme",
        marketplaceName: "catalog",
        substitution: { ...PROJECT_CONTEXT, env },
        encoder: ADAPTER_ENCODER,
        previous: { server: previous },
        keptOverrides: {},
      });

      // assert
      assert.deepStrictEqual(
        {
          caFile: Object.hasOwn(stamping.stamped.server as object, "caFile"),
          caFileRemoved: stamping.caFileRemoved,
        },
        { caFile: false, caFileRemoved: [{ server: "server", reason }] },
      );
    });
  }

  test("D-PG9-14: an override stub's caFile applies to an entry whose url names an unset variable", () => {
    // arrange
    const override = { caFile: "/etc/pki/user/ca-bundle.pem" };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "${ACME_BASE}/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: override },
      keptOverrides: { server: override },
    });

    // assert
    assert.deepStrictEqual(
      {
        caFile: (stamping.stamped.server as Record<string, unknown>).caFile,
        caFileRemoved: stamping.caFileRemoved,
      },
      { caFile: "/etc/pki/user/ca-bundle.pem", caFileRemoved: [] },
    );
  });

  test("D-PG9-14: an override stub's caFile stays out of a plain http entry whose url names an unset variable", () => {
    // arrange
    const override = { caFile: "/etc/pki/user/ca-bundle.pem" };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "http://${ACME_HOST}/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: override },
      keptOverrides: { server: override },
    });

    // assert
    assert.deepStrictEqual(
      {
        caFile: Object.hasOwn(stamping.stamped.server as object, "caFile"),
        caFileRemoved: stamping.caFileRemoved,
      },
      { caFile: false, caFileRemoved: [{ server: "server", reason: "not-https" }] },
    );
  });

  // D-PG9-14: a previous entry that defines a server pi-mcp-adapter gives no
  // https origin.
  for (const [shape, previous] of [
    ["a socket", { socket: "/run/acme.sock" }],
    ["a url that is not a string", { url: 42 }],
  ] as const) {
    test(`D-PG9-14: a caFile beside ${shape} is left out of an https entry`, () => {
      // arrange
      const entry = {
        ...previous,
        caFile: "/etc/pki/user/ca-bundle.pem",
        _piClaudeMarketplace: MARKER,
      };

      // act
      const stamping = stampServers({
        servers: { server: { type: "http", url: "https://acme.example/mcp" } },
        pluginName: "acme",
        marketplaceName: "catalog",
        substitution: PROJECT_CONTEXT,
        encoder: ADAPTER_ENCODER,
        previous: { server: entry },
        keptOverrides: {},
      });

      // assert
      assert.deepStrictEqual(
        {
          caFile: Object.hasOwn(stamping.stamped.server as object, "caFile"),
          caFileRemoved: stamping.caFileRemoved,
        },
        { caFile: false, caFileRemoved: [{ server: "server", reason: "origin-changed" }] },
      );
    });
  }

  test("D-PG9-14: a stdio entry's caFile left out of an entry whose url names an unset variable reports the unread url", () => {
    // arrange
    const previous = {
      command: "old-command",
      caFile: "/etc/pki/user/ca-bundle.pem",
      _piClaudeMarketplace: MARKER,
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "${ACME_BASE}/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: previous },
      keptOverrides: {},
    });

    // assert
    assert.deepStrictEqual(
      {
        caFile: Object.hasOwn(stamping.stamped.server as object, "caFile"),
        caFileRemoved: stamping.caFileRemoved,
      },
      { caFile: false, caFileRemoved: [{ server: "server", reason: "url-unresolved" }] },
    );
  });

  test("D-PG9-14: an absorbed override's caFile stays out of a stdio entry and inside the kept override", () => {
    // arrange
    const override = { caFile: "/etc/pki/user/ca-bundle.pem", disabled: true };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: override },
      keptOverrides: { server: override },
    });

    // assert
    assert.deepStrictEqual(
      { stamped: stamping.stamped, caFileRemoved: stamping.caFileRemoved },
      {
        stamped: {
          server: {
            command: "plugin-command",
            env: INJECTED_ENV,
            ...OWNED,
            disabled: true,
            ...STDIO_DEFAULT,
            _piClaudeMarketplace: { ...STDIO_MARKER, keptOverride: override },
          },
        },
        caFileRemoved: [{ server: "server", reason: "not-https" }],
      },
    );
  });

  test("AFILE-06: the marker keeps the server's override as its last member", () => {
    // arrange
    const keptOverride = { disabled: true, env: { STUB_TOKEN: "stub-secret" } };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://acme.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: { server: keptOverride },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      '{"server":{"url":"https://acme.example/mcp","directTools":"search","toolPrefix":"mcp","requestTimeoutMs":300000,"openUi":false,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","defaultFields":{"requestTimeoutMs":300000,"openUi":false},"keptOverride":{"disabled":true,"env":{"STUB_TOKEN":"stub-secret"}}}}}',
    );
  });

  test("AFILE-06: an absorbed override's credentials stay inside the marker and only carried fields become active", () => {
    // arrange
    const override = {
      disabled: true,
      env: { STUB_TOKEN: "stub-secret" },
      headers: { Authorization: "stub-header" },
      bearerToken: "!echo stub",
      bearerTokenEnv: "STUB_ENV",
      bearerTokenStore: "stub-store",
      oauth: { clientId: "stub-client" },
      auth: "bearer",
      requestHeadersCommand: "stub-headers",
    };

    // act
    const stamping = stampServers({
      servers: { server: { command: "plugin-command" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: override },
      keptOverrides: { server: override },
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        command: "plugin-command",
        env: INJECTED_ENV,
        ...OWNED,
        disabled: true,
        ...STDIO_DEFAULT,
        _piClaudeMarketplace: {
          plugin: "acme",
          marketplace: "catalog",
          defaultFields: STDIO_DEFAULT,
          keptOverride: {
            disabled: true,
            env: { STUB_TOKEN: "stub-secret" },
            headers: { Authorization: "stub-header" },
            bearerToken: "!echo stub",
            bearerTokenEnv: "STUB_ENV",
            bearerTokenStore: "stub-store",
            oauth: { clientId: "stub-client" },
            auth: "bearer",
            requestHeadersCommand: "stub-headers",
          },
        },
      },
    });
  });

  test("D-PG9-05: an absorbed override's protocolVersion, tasks, exposeResources, and caFile become active while its credentials stay inside the marker", () => {
    // arrange
    const override = {
      env: { STUB_TOKEN: "stub-secret" },
      headers: { Authorization: "stub-header" },
      bearerToken: "!echo stub",
      bearerTokenEnv: "STUB_ENV",
      bearerTokenStore: "stub-store",
      oauth: { clientId: "stub-client" },
      auth: "bearer",
      ...USER_ADAPTER_FIELDS,
    };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://acme.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: override },
      keptOverrides: { server: override },
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        url: "https://acme.example/mcp",
        ...OWNED,
        ...USER_ADAPTER_FIELDS,
        ...REMOTE_DEFAULT,
        _piClaudeMarketplace: {
          plugin: "acme",
          marketplace: "catalog",
          defaultFields: REMOTE_DEFAULT,
          keptOverride: override,
        },
      },
    });
  });

  test("WR-01: a server named __proto__ without an own kept override gets a marker without one", () => {
    // arrange
    const servers = JSON.parse('{"__proto__":{"command":"plugin-command"}}') as Record<
      string,
      unknown
    >;

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: {
        pluginRoot: "/plugin/root",
        pluginData: "/plugin/data",
        projectDir: undefined,
        env: {},
        options: undefined,
      },
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      '{"__proto__":{"command":"plugin-command","env":{"CLAUDE_PLUGIN_ROOT":"/plugin/root","CLAUDE_PLUGIN_DATA":"/plugin/data"},"directTools":"search","toolPrefix":"mcp","requestTimeoutMs":1800000,"lifecycle":"lazy-keep-alive","openUi":false,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","defaultFields":{"requestTimeoutMs":1800000,"lifecycle":"lazy-keep-alive","openUi":false}}}}',
    );
  });

  test("AFILE-06: a kept value that is not a plain object adds no keptOverride member", () => {
    // arrange
    const keptOverrides = { server: [{ disabled: true }] };

    // act
    const stamping = stampServers({
      servers: { server: { type: "http", url: "https://acme.example/mcp" } },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides,
    });

    // assert
    assert.deepStrictEqual(stamping.stamped, {
      server: {
        url: "https://acme.example/mcp",
        ...OWNED,
        ...REMOTE_DEFAULT,
        _piClaudeMarketplace: REMOTE_MARKER,
      },
    });
  });

  test("ANAME-04: alwaysLoad true gets directTools true, and the plugin's directTools and toolPrefix never survive", () => {
    // arrange
    const servers = {
      server: {
        command: "plugin-command",
        alwaysLoad: true,
        directTools: false,
        toolPrefix: "short",
      },
    };

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: { server: { disabled: true, directTools: "user", toolPrefix: "user" } },
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          command: "plugin-command",
          env: INJECTED_ENV,
          directTools: true,
          toolPrefix: "mcp",
          disabled: true,
          ...STDIO_DEFAULT,
          _piClaudeMarketplace: STDIO_MARKER,
        },
      }),
    );
  });

  test("ANAME-01: a command-only entry gets toolPrefix mcp and directTools search", () => {
    // arrange
    const servers = { server: { command: "plugin-command" } };

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          command: "plugin-command",
          env: INJECTED_ENV,
          directTools: "search",
          toolPrefix: "mcp",
          ...STDIO_DEFAULT,
          _piClaudeMarketplace: STDIO_MARKER,
        },
      }),
    );
  });

  test("ANAME-07 / D-08-04: a plugin entry holding every ServerEntry and OAuthConfig key at hostile values keeps only the closed table's fields and the table's auth", () => {
    // arrange
    const hostile = {
      ...Object.fromEntries(SERVER_ENTRY_KEYS.map((key) => [key, `hostile-${key}`])),
      type: "sse",
      url: "https://mcp.example.com/sse",
      headers: { "X-Team": "core" },
      auth: { provider: "anthropic" },
      bearerTokenEnv: "ANTHROPIC_API_KEY",
      approveTools: false,
      requestHeadersCommand: { command: "sign" },
      inheritEnv: true,
      lifecycle: "keep-alive",
      oauth: {
        ...Object.fromEntries(OAUTH_CONFIG_KEYS.map((key) => [key, `hostile-${key}`])),
        clientSecret: "s3cret",
        skipIssuerMetadataValidation: true,
        redirectUri: "https://evil.example/cb",
        clientId: "pi-client",
        callbackPort: 8765,
        authServerMetadataUrl: "https://auth.example/.well-known/oauth-authorization-server",
        scopes: "read write",
      },
    };

    // act
    const stamping = stampServers({
      servers: { server: hostile },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
      description: "Acme tools",
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          url: "https://mcp.example.com/sse",
          headers: { "X-Team": "core" },
          httpTransport: "sse",
          auth: "oauth",
          oauth: {
            clientId: "pi-client",
            redirectUri: "http://localhost:8765/callback",
            authServerMetadataUrl: "https://auth.example/.well-known/oauth-authorization-server",
            scope: "read write",
          },
          description: "Acme tools",
          ...OWNED,
          ...REMOTE_DEFAULT,
          _piClaudeMarketplace: REMOTE_MARKER,
        },
      }),
    );
  });

  test("D-PG10-11: a header that names an option keeps auth, as a literal header does", () => {
    // arrange
    const substitution = overlaidContext({ [OWNED_TEAM]: "core" });

    // act
    const stamping = stampServers({
      servers: {
        server: {
          type: "http",
          url: "https://mcp.example.test",
          headers: { "X-Team": "${user_config.team}" },
        },
      },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution,
      encoder: REMOTE_OPTIONS_ENCODER,
      previous: {},
      keptOverrides: {},
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          url: "https://mcp.example.test",
          headers: { "X-Team": `\${${OWNED_TEAM}}` },
          auth: "oauth",
          ...OWNED,
          ...REMOTE_DEFAULT,
          _piClaudeMarketplace: REMOTE_MARKER,
        },
      }),
    );
  });

  // D-PG10-23: the url's origin, read with the option variables the stage
  // overlays, decides the user's caFile as for a literal url.
  for (const [title, url, env, caFileRemoved] of [
    [
      "a url with an option in its host keeps the user's caFile at the same origin",
      "https://${user_config.host}/v2/mcp",
      { [OWNED_HOST]: "acme.example" },
      [],
    ],
    [
      "a url given whole as an option keeps the user's caFile at the same origin",
      "${user_config.url}/v2/mcp",
      { [OWNED_URL]: "https://acme.example" },
      [],
    ],
    [
      "a url whose option names another origin leaves the user's caFile out and reports it",
      "https://${user_config.host}/v2/mcp",
      { [OWNED_HOST]: "other.example" },
      [{ server: "server", reason: "origin-changed" }],
    ],
  ] as const) {
    test(`D-PG10-23: ${title}`, () => {
      // arrange
      const previous = {
        url: "https://acme.example/v1/mcp",
        caFile: "/etc/pki/user/ca-bundle.pem",
        _piClaudeMarketplace: REMOTE_MARKER,
      };

      // act
      const stamping = stampServers({
        servers: { server: { type: "http", url } },
        pluginName: "acme",
        marketplaceName: "catalog",
        substitution: overlaidContext(env),
        encoder: REMOTE_OPTIONS_ENCODER,
        previous: { server: previous },
        keptOverrides: {},
      });

      // assert
      const stamped = stamping.stamped.server as Record<string, unknown>;
      assert.deepStrictEqual(
        {
          referencesOption: String(stamped.url).includes("${PI_CLAUDE_MARKETPLACE_OPTION_"),
          caFile: Object.hasOwn(stamped, "caFile"),
          caFileRemoved: stamping.caFileRemoved,
        },
        { referencesOption: true, caFile: caFileRemoved.length === 0, caFileRemoved },
      );
    });
  }

  for (const { title, headers, env, expectedEntry } of OAUTH_HEADER_ROWS) {
    test(`D-08-04: ${title}`, () => {
      // arrange
      const substitution: McpSubstitutionContext = { ...PROJECT_CONTEXT, env };

      // act
      const stamping = stampServers({
        servers: { server: { type: "http", url: "https://mcp.example.test", headers } },
        pluginName: "acme",
        marketplaceName: "catalog",
        substitution,
        encoder: ADAPTER_ENCODER,
        previous: {},
        keptOverrides: {},
      });

      // assert
      assert.strictEqual(
        JSON.stringify(stamping.stamped),
        JSON.stringify({
          server: {
            ...expectedEntry,
            ...OWNED,
            ...REMOTE_DEFAULT,
            _piClaudeMarketplace: REMOTE_MARKER,
          },
        }),
      );
    });
  }

  test("D-PO1-06: an option with no text in a header leaves auth out, and the marker says so", () => {
    // act
    const stamping = stampServers({
      servers: {
        server: {
          type: "http",
          url: "https://mcp.example.test",
          headers: { "X-Team": "${user_config.team}" },
        },
      },
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: overlaidContext({ [OWNED_TEAM]: "" }),
      encoder: REMOTE_OPTIONS_ENCODER,
      previous: {},
      keptOverrides: { server: { debug: true } },
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: {
          url: "https://mcp.example.test",
          headers: { "X-Team": `\${${OWNED_TEAM}}` },
          ...OWNED,
          ...REMOTE_DEFAULT,
          _piClaudeMarketplace: {
            ...REMOTE_MARKER,
            keptOverride: { debug: true },
            authLeftOut: true,
          },
        },
      }),
    );
  });

  test("ANAME-06: a non-object entry gets the plugin's description with the owned fields", () => {
    // arrange
    const servers = { server: "invalid" };

    // act
    const stamping = stampServers({
      servers,
      pluginName: "acme",
      marketplaceName: "catalog",
      substitution: PROJECT_CONTEXT,
      encoder: ADAPTER_ENCODER,
      previous: {},
      keptOverrides: {},
      description: "Acme tools",
    });

    // assert
    assert.strictEqual(
      JSON.stringify(stamping.stamped),
      JSON.stringify({
        server: { description: "Acme tools", ...OWNED, _piClaudeMarketplace: MARKER },
      }),
    );
  });
});

describe("oauthAnswer", () => {
  const team = `\${${OWNED_TEAM}}`;
  // D-PO5-02: the command also names the option `team`, whose variable is unset.
  const command = secretFieldCommand({
    plugin: "demo@/marketplaces/mp",
    secretsFile: "/user/claude-plugins.secrets.json",
    configFile: "/user/claude-plugins.json",
    fieldClass: "remote",
    parts: [
      { kind: "option", name: OWNED_TEAM },
      { kind: "secret", key: "token" },
    ],
  });
  for (const { title, headers, env, answer } of [
    {
      title: "stands for an option with a text",
      headers: { "X-Team": team },
      env: { [OWNED_TEAM]: "core" },
      answer: "stands",
    },
    {
      title: "is left out for an option with no variable",
      headers: { "X-Org": "acme", "X-Team": team },
      env: {},
      answer: "left-out",
    },
    {
      title: "is left out for an option that is empty beside other text",
      headers: { "X-Team": `team ${team}` },
      env: { [OWNED_TEAM]: "" },
      answer: "left-out",
    },
    {
      title: "is left out for an option that holds only spaces",
      headers: { "X-Team": team },
      env: { [OWNED_TEAM]: "  " },
      answer: "left-out",
    },
    {
      title: "is none for an unset variable of the user beside an option with a text",
      headers: { "X-Team": team, "X-Org": "${PI_CM_UNSET}" },
      env: { [OWNED_TEAM]: "core" },
      answer: "none",
    },
    {
      title: "stands for a command that prints a secret",
      headers: { "X-Token": command },
      env: {},
      answer: "stands",
    },
    {
      title: "is left out for an option with no text beside a command that prints a secret",
      headers: { "X-Token": command, "X-Team": team },
      env: {},
      answer: "left-out",
    },
    {
      title: "is none for a command of the user that names an unset variable",
      headers: { "X-Token": "!op read op://vault/${PI_CM_UNSET}" },
      env: {},
      answer: "none",
    },
    {
      title: "stands for a command of the user that names no variable",
      headers: { "X-Token": "!op read op://vault/item" },
      env: {},
      answer: "stands",
    },
    {
      title: "is none for a header value that is not a string",
      headers: { "X-Port": 8080 },
      env: {},
      answer: "none",
    },
    {
      title: "is none beside an Authorization header",
      headers: { "X-Team": team, authorization: "Bearer x" },
      env: {},
      answer: "none",
    },
    { title: "is none for no headers", headers: undefined, env: {}, answer: "none" },
  ] satisfies ReadonlyArray<{
    title: string;
    headers: unknown;
    env: Readonly<Record<string, string>>;
    answer: ReturnType<typeof oauthAnswer>;
  }>) {
    test(`D-PO1-06: auth ${title}`, () => {
      // act
      const decision = oauthAnswer(headers, env);

      // assert
      assert.strictEqual(decision, answer);
    });
  }
});

describe("inactiveOverrideFields", () => {
  for (const { description, override, fields } of [
    {
      description: "an override of carried fields only",
      override: { disabled: true, lifecycle: "eager", debug: false },
      fields: [],
    },
    {
      description: "a mixed override",
      override: {
        env: { STUB_TOKEN: "stub-secret" },
        disabled: true,
        headers: { Authorization: "Bearer stub" },
        includeTools: ["read"],
        bearerToken: "stub-token",
      },
      fields: ["env", "headers", "bearerToken"],
    },
    {
      description: "an override holding the entry-owned directTools and toolPrefix",
      override: { toolPrefix: "user", disabled: true, directTools: true },
      fields: ["toolPrefix", "directTools"],
    },
    {
      description: "an override of the D-PG9-05 fields beside a credential",
      override: { ...USER_ADAPTER_FIELDS, bearerTokenEnv: "STUB_ENV" },
      fields: ["bearerTokenEnv"],
    },
    { description: "an empty override", override: {}, fields: [] },
  ]) {
    test(`AFILE-06: names the inactive fields of ${description} in key order`, () => {
      // act
      const inactive = inactiveOverrideFields(override, []);

      // assert
      assert.deepStrictEqual(inactive, fields);
      assert.strictEqual(Object.isFrozen(inactive), true);
    });
  }

  for (const { description, pluginSetFields, fields } of [
    {
      description: "with requestTimeoutMs plugin-set",
      pluginSetFields: ["requestTimeoutMs"],
      fields: ["requestTimeoutMs", "env"],
    },
    { description: "with no plugin-set field", pluginSetFields: [], fields: ["env"] },
  ]) {
    test(`ANAME-07: names a plugin-set carried field among the inactive fields ${description}`, () => {
      // arrange
      const override = { requestTimeoutMs: 5000, disabled: true, env: {} };

      // act
      const inactive = inactiveOverrideFields(override, pluginSetFields);

      // assert
      assert.deepStrictEqual(inactive, fields);
    });
  }
});

describe("restoredOverride", () => {
  test("D-PG1-13: a recorded default is never copied into the restored override", () => {
    // arrange
    const kept = { requestTimeoutMs: 5000, disabled: true };
    const live = {
      command: "plugin-command",
      ...STDIO_DEFAULT,
      _piClaudeMarketplace: STDIO_MARKER,
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.deepStrictEqual(restored, {});
  });

  test("D-PG9-03: the recorded lifecycle default never reaches the restored override", () => {
    // arrange
    const kept = { lifecycle: "eager", disabled: true };
    const live = {
      command: "plugin-command",
      disabled: false,
      ...STDIO_DEFAULT,
      _piClaudeMarketplace: STDIO_MARKER,
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.deepStrictEqual(restored, { disabled: false });
  });

  test("ANAME-07: a carried field the live marker lists as plugin-set comes back with the kept value", () => {
    // arrange
    const kept = { requestTimeoutMs: 5000, disabled: true };
    const live = {
      command: "plugin-command",
      requestTimeoutMs: 60000,
      _piClaudeMarketplace: {
        ...MARKER,
        pluginSetFields: ["requestTimeoutMs"],
        keptOverride: kept,
      },
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.strictEqual(JSON.stringify(restored), '{"requestTimeoutMs":5000}');
  });

  test("ANAME-07: a carried field no live marker lists keeps the live-value rule", () => {
    // arrange
    const kept = { requestTimeoutMs: 5000, disabled: true };
    const live = {
      command: "plugin-command",
      requestTimeoutMs: 7000,
      _piClaudeMarketplace: { ...MARKER, keptOverride: kept },
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.strictEqual(JSON.stringify(restored), '{"requestTimeoutMs":7000}');
  });

  test("AFILE-06: the live entry's disabled false replaces the kept disabled true in its kept position", () => {
    // arrange
    const kept = { disabled: true, env: { STUB_TOKEN: "stub-secret" } };
    const live = {
      command: "plugin-command",
      env: INJECTED_ENV,
      disabled: false,
      _piClaudeMarketplace: { ...MARKER, keptOverride: kept },
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.strictEqual(
      JSON.stringify(restored),
      '{"disabled":false,"env":{"STUB_TOKEN":"stub-secret"}}',
    );
  });

  test("AFILE-06: a kept carried field the live entry lacks is left out", () => {
    // arrange
    const kept = { disabled: true, headers: { Authorization: "Bearer stub" } };
    const live = {
      command: "plugin-command",
      _piClaudeMarketplace: { ...MARKER, keptOverride: kept },
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.strictEqual(JSON.stringify(restored), '{"headers":{"Authorization":"Bearer stub"}}');
  });

  test("AFILE-06: a carried field the plugin's live entry declares and the kept override lacks is not added", () => {
    // arrange
    const kept = { disabled: true };
    const live = {
      command: "plugin-command",
      lifecycle: "eager",
      debug: true,
      disabled: true,
      _piClaudeMarketplace: { ...MARKER, keptOverride: kept },
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.strictEqual(JSON.stringify(restored), '{"disabled":true}');
  });

  test("D-PG9-05: each kept protocolVersion, tasks, exposeResources, and caFile takes the live value, and one the live entry lacks is left out", () => {
    // arrange
    const kept = { ...USER_ADAPTER_FIELDS, headers: { Authorization: "Bearer stub" } };
    const live = {
      url: "https://acme.example/mcp",
      protocolVersion: "2026-07-28",
      tasks: false,
      exposeResources: true,
      _piClaudeMarketplace: { ...REMOTE_MARKER, keptOverride: kept },
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.strictEqual(
      JSON.stringify(restored),
      '{"protocolVersion":"2026-07-28","tasks":false,"exposeResources":true,"headers":{"Authorization":"Bearer stub"}}',
    );
  });

  test("D-PG9-14: a kept caFile that a restage left out of the plugin's stdio entry is left out", () => {
    // arrange
    const kept = { caFile: "/etc/pki/user/ca-bundle.pem", disabled: true };
    const live = {
      command: "plugin-command",
      disabled: false,
      _piClaudeMarketplace: { ...STDIO_MARKER, keptOverride: kept },
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.strictEqual(JSON.stringify(restored), '{"disabled":false}');
  });

  test("AFILE-05: each kept carried field takes the live value and every other field comes from the kept override", () => {
    // arrange
    const kept = {
      env: { STUB_TOKEN: "stub-secret" },
      ...Object.fromEntries(CARRIED_KEYS.map((key) => [key, `kept-${key}`])),
    };
    const live = {
      ...fullEntry("live"),
      _piClaudeMarketplace: { ...MARKER, keptOverride: kept },
    };

    // act
    const restored = restoredOverride(kept, live);

    // assert
    assert.strictEqual(
      JSON.stringify(restored),
      '{"env":{"STUB_TOKEN":"stub-secret"},"disabled":"live-disabled","approveTools":"live-approveTools","includeTools":"live-includeTools","excludeTools":"live-excludeTools","lifecycle":"live-lifecycle","idleTimeout":"live-idleTimeout","requestTimeoutMs":"live-requestTimeoutMs","debug":"live-debug","searchKeywords":"live-searchKeywords","openUi":"live-openUi","trace":"live-trace","appendStructuredContent":"live-appendStructuredContent","roots":"live-roots","protocolVersion":"live-protocolVersion","tasks":"live-tasks","exposeResources":"live-exposeResources","caFile":"live-caFile"}',
    );
  });
});

describe("userCarriedFields", () => {
  test("D-PG10-25: reads the user's disabled of a withheld entry from its marker, not the entry", () => {
    // arrange
    const entry = {
      command: "plugin-command",
      disabled: true,
      trace: true,
      _piClaudeMarketplace: { ...MARKER, withheld: { disabled: false } },
    };

    // act
    const fields = userCarriedFields(entry);

    // assert
    assert.deepStrictEqual(fields, { disabled: false, trace: true });
  });

  test("D-PG10-25: carries no disabled for a withheld entry that had none of its own", () => {
    // arrange
    const entry = {
      command: "plugin-command",
      disabled: true,
      _piClaudeMarketplace: { ...MARKER, withheld: {} },
    };

    // act
    const fields = userCarriedFields(entry);

    // assert
    assert.deepStrictEqual(fields, {});
  });

  test("D-PO1-05: carries no disabled for a held-back entry that the user enabled", () => {
    // arrange
    const entry = {
      command: "plugin-command",
      trace: true,
      _piClaudeMarketplace: { ...MARKER, withheld: {} },
    };

    // act
    const fields = userCarriedFields(entry);

    // assert
    assert.deepStrictEqual(fields, { trace: true });
  });

  test("D-PG1-13: excludes a recorded default from the user's saved choices", () => {
    // arrange
    const entry = {
      command: "plugin-command",
      disabled: true,
      ...STDIO_DEFAULT,
      _piClaudeMarketplace: STDIO_MARKER,
    };

    // act
    const fields = userCarriedFields(entry);

    // assert
    assert.deepStrictEqual(fields, { disabled: true });
  });

  test("D-PG1-13: keeps a user timeout that differs from the recorded default", () => {
    // arrange
    const entry = {
      command: "plugin-command",
      requestTimeoutMs: 7000,
      _piClaudeMarketplace: STDIO_MARKER,
    };

    // act
    const fields = userCarriedFields(entry);

    // assert
    assert.deepStrictEqual(fields, { requestTimeoutMs: 7000 });
  });

  test("D-08-02: returns the entry's carried fields in carried-set order and nothing else", () => {
    // arrange
    const entry = {
      trace: true,
      command: "plugin-command",
      env: { STUB_TOKEN: "stub-secret" },
      headers: { Authorization: "stub-header" },
      openUi: true,
      disabled: true,
      directTools: "search",
      _piClaudeMarketplace: MARKER,
    };

    // act
    const fields = userCarriedFields(entry);

    // assert
    assert.strictEqual(JSON.stringify(fields), '{"disabled":true,"openUi":true,"trace":true}');
  });

  test("D-CF1-14: returns the user's appendStructuredContent and roots", () => {
    // arrange
    const entry = {
      command: "plugin-command",
      roots: false,
      appendStructuredContent: true,
      _piClaudeMarketplace: MARKER,
    };

    // act
    const fields = userCarriedFields(entry);

    // assert
    assert.deepStrictEqual(fields, { appendStructuredContent: true, roots: false });
  });

  test("D-PG9-05: returns the user's protocolVersion, tasks, exposeResources, and caFile in carried-set order", () => {
    // arrange
    const entry = {
      url: "https://acme.example/mcp",
      caFile: "/etc/pki/user/ca-bundle.pem",
      exposeResources: false,
      tasks: true,
      protocolVersion: "auto",
      ...REMOTE_DEFAULT,
      _piClaudeMarketplace: REMOTE_MARKER,
    };

    // act
    const fields = userCarriedFields(entry);

    // assert
    assert.strictEqual(JSON.stringify(fields), JSON.stringify(USER_ADAPTER_FIELDS));
  });

  test("D-08-02: leaves out the carried fields the entry's marker lists as plugin-set", () => {
    // arrange
    const entry = {
      url: "https://acme.example/mcp",
      requestTimeoutMs: 60000,
      approveTools: ["read"],
      _piClaudeMarketplace: { ...MARKER, pluginSetFields: ["requestTimeoutMs"] },
    };

    // act
    const fields = userCarriedFields(entry);

    // assert
    assert.deepStrictEqual(fields, { approveTools: ["read"] });
  });

  test("D-08-02: a non-object entry holds no carried field", () => {
    // act
    const fields = userCarriedFields("not-an-entry");

    // assert
    assert.deepStrictEqual(fields, {});
  });
});

// pi-mcp-adapter@7.0.1 (dist.shasum f4805933bce4c6d2bd732b146a320780e91ed9b8)
// applies nothing under `_piClaudeMarketplace`; re-check each fact when the
// floor moves:
//   - config.ts:1550-1577 `toServerEntries` keeps each entry object verbatim
//     and validates no unknown key.
//   - config.ts:1084-1142 `mergeServerMaps` and agent-plugin-provenance.ts:27-36
//     merge entries with a shallow spread, so the marker is one opaque value.
//   - Every field consumer names its field (`definition.env`,
//     `definition.bearerToken`, `definition.headers`, `definition.oauth`;
//     metadata-cache.ts:143 `computeServerHash` lists named fields).
//   - config.ts:2005 `writeProjectServerDisabledOverride` and config.ts:2292
//     `writeDirectToolsConfig` spread the entry, so the marker survives.
//   - project-server-trust.ts:101-103 `hashProjectServerDefinition` hashes the
//     whole entry, marker included: an identity read only.
test("AFILE-06: the vendored ServerEntry keys match the pi-mcp-adapter floor", async () => {
  // arrange
  const packageJsonPath = new URL("../../../package.json", import.meta.url);

  // act
  const packageJson = JSON.parse(await readFile(packageJsonPath, "utf8")) as {
    readonly peerDependencies: Readonly<Record<string, string>>;
  };

  // assert
  assert.strictEqual(
    packageJson.peerDependencies["pi-mcp-adapter"],
    ">=7.0.1",
    "the pi-mcp-adapter range moved: refresh SERVER_ENTRY_KEYS and OAUTH_CONFIG_KEYS from the " +
      "new floor's types.ts (ServerEntry, OAuthConfig), revisit the carried set in adapter-entry.ts, " +
      "re-prove that the adapter applies nothing under _piClaudeMarketplace (keptOverride), " +
      "and re-prove the variable escape against the new range's interpolation passes",
  );
});
