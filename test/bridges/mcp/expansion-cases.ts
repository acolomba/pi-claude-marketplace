// Shared raw -> written -> Claude-output cases for plugin MCP variables
// (AVAR-01..03, AVAR-05). Each row is one raw field value, the environment at
// install, the value this extension writes, the environment when the server
// connects, and Claude Code's output for that field, derived by hand from
// Claude's rule. `substitute.test.ts` checks `written`, `missing` and
// `blanked`. The adapter conformance test feeds `written` through
// pi-mcp-adapter's real call chain for `field` with
// `PI_CLAUDE_MARKETPLACE_EMPTY=""` and `runtimeEnv`, and expects
// `claudeOutput`. Between them, the built-in unit test
// (`builtin-entry.test.ts`) and the Pi conformance test
// (`mcp-builtin-encoding-conformance.test.ts`) run each row through
// `builtinServerConfig` with `runtimeEnv` as the session environment and
// expect `claudeOutput`: the unit test for the fields Pi does not resolve, and
// the conformance test, through Pi's resolver, for `env` and `headers`.
// Every reference a row keeps without a default is set in `runtimeEnv`; a
// reference with a default may be unset there (D-CF1-13).

/** Where a raw value sits in the translated entry. */
export type ExpansionField =
  | "command"
  | "args"
  | "env"
  | "env-builtin"
  | "url"
  | "headers"
  | "oauth.clientId"
  | "oauth.scope"
  | "oauth.authServerMetadataUrl";

/** One field value's expected install-time and runtime behavior. */
export interface ExpansionCase {
  readonly title: string;
  readonly field: ExpansionField;
  /** The install scope; project when absent. */
  readonly scope?: "user" | "project";
  readonly raw: string;
  readonly installEnv: Readonly<Record<string, string>>;
  readonly written: string;
  readonly missing: readonly string[];
  /** The set deny-listed names withheld from `url` or `headers`; none when absent. */
  readonly blanked?: readonly string[];
  readonly runtimeEnv: Readonly<Record<string, string>>;
  readonly claudeOutput: string;
}

/** The builtin paths every case expands against. */
export const EXPANSION_BUILTINS = {
  pluginRoot: "/plugins/acme",
  pluginData: "/data/mp/acme",
  projectDir: "/work/project",
} as const;

/**
 * One row's input as the built-in tests use it: the field, the raw value, and
 * the session environment. A row title names pi-mcp-adapter's install-time
 * values, which the built-in path does not write, so a built-in case title
 * names this input instead.
 */
export function builtinRowInput(row: ExpansionCase): string {
  const variables =
    Object.keys(row.runtimeEnv).length === 0
      ? "no session variable"
      : `the session variables ${JSON.stringify(row.runtimeEnv)}`;
  return `the ${row.field} value ${JSON.stringify(row.raw)} with ${variables}`;
}

const SPLIT = "{env:PI_CLAUDE_MARKETPLACE_EMPTY}";

const SECRET_ENV = { PI_CM_SECRET: "secret-value" };

// D-PO1-05: the process variable of an option of another plugin.
const OTHER_OPTION = "PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152";

const OTHER_OPTION_ENV = { [OTHER_OPTION]: "dummy-other" };

export const EXPANSION_CASES: readonly ExpansionCase[] = [
  {
    title: "AVAR-01: command ${CLAUDE_PLUGIN_ROOT} becomes the plugin root",
    field: "command",
    raw: "${CLAUDE_PLUGIN_ROOT}/bin/server",
    installEnv: {},
    written: "/plugins/acme/bin/server",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "/plugins/acme/bin/server",
  },
  {
    title: "AVAR-01: args ${CLAUDE_PROJECT_DIR} becomes the project root at project scope",
    field: "args",
    raw: "${CLAUDE_PROJECT_DIR}",
    installEnv: {},
    written: "/work/project",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "/work/project",
  },
  {
    title: "AVAR-01: args ${CLAUDE_PROJECT_DIR} stays a reference at user scope",
    field: "args",
    scope: "user",
    raw: "${CLAUDE_PROJECT_DIR}",
    installEnv: {},
    written: "${CLAUDE_PROJECT_DIR}",
    missing: [],
    runtimeEnv: { CLAUDE_PROJECT_DIR: "/work/project" },
    claudeOutput: "/work/project",
  },
  {
    title: "AVAR-02: args with a variable unset at install keeps the reference and reports it",
    field: "args",
    raw: "--site=${PI_CM_SITE}",
    installEnv: {},
    written: "--site=${PI_CM_SITE}",
    missing: ["PI_CM_SITE"],
    runtimeEnv: { PI_CM_SITE: "us5" },
    claudeOutput: "--site=us5",
  },
  {
    title: "D-CF1-13: args ${VAR:-default} with the variable unset keeps the default",
    field: "args",
    raw: "${PI_CM_LEVEL:-info}",
    installEnv: {},
    written: "${PI_CM_LEVEL:-info}",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "info",
  },
  {
    title: "D-CF1-13: args ${VAR:-default} takes a variable set after install",
    field: "args",
    raw: "${PI_CM_LEVEL:-info}",
    installEnv: {},
    written: "${PI_CM_LEVEL:-info}",
    missing: [],
    runtimeEnv: { PI_CM_LEVEL: "warn" },
    claudeOutput: "warn",
  },
  {
    title: "D-CF1-13: args ${VAR:-default} with the variable set to empty keeps the default",
    field: "args",
    raw: "${PI_CM_LEVEL:-info}",
    installEnv: { PI_CM_LEVEL: "" },
    written: "${PI_CM_LEVEL:-info}",
    missing: [],
    runtimeEnv: { PI_CM_LEVEL: "" },
    claudeOutput: "",
  },
  {
    title: "VER-05: args ${VAR:-default} keeps a default of spaces unchanged",
    field: "args",
    raw: "${PI_CM_PAD:-   }",
    installEnv: {},
    written: "${PI_CM_PAD:-   }",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "   ",
  },
  {
    title: "VER-05: args ${VAR:-default} keeps a non-ASCII default unchanged",
    field: "args",
    raw: "${PI_CM_NAME:-café 😀}",
    installEnv: {},
    written: "${PI_CM_NAME:-café 😀}",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "café 😀",
  },
  {
    title: "D-CF1-13: args a default holding $env: is resolved at install and split",
    field: "args",
    raw: "${PI_CM_LEVEL:-$env:PI_CM_SECRET}",
    installEnv: {},
    written: `$env${SPLIT}:PI_CM_SECRET`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "$env:PI_CM_SECRET",
  },
  {
    title: "AVAR-02: headers with a set variable keeps the reference",
    field: "headers",
    raw: "Bearer ${PI_CM_TOKEN}",
    installEnv: { PI_CM_TOKEN: "token-value" },
    written: "Bearer ${PI_CM_TOKEN}",
    missing: [],
    runtimeEnv: { PI_CM_TOKEN: "token-value" },
    claudeOutput: "Bearer token-value",
  },
  {
    title: "VER-05: headers ${VAR:-} with the variable unset is empty at connect",
    field: "headers",
    raw: "${DD_API_KEY:-}",
    installEnv: {},
    written: "${DD_API_KEY:-}",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "",
  },
  {
    title: "D-CF1-13: url ${VAR:-default} with the variable unset keeps the default",
    field: "url",
    raw: "${LOGFIRE_MCP_URL:-https://logfire-us.pydantic.dev/mcp}",
    installEnv: {},
    written: "${LOGFIRE_MCP_URL:-https://logfire-us.pydantic.dev/mcp}",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "https://logfire-us.pydantic.dev/mcp",
  },
  {
    title: "D-CF1-13: url ${VAR:-default} with the variable set keeps the default",
    field: "url",
    raw: "${LOGFIRE_MCP_URL:-https://logfire-us.pydantic.dev/mcp}",
    installEnv: { LOGFIRE_MCP_URL: "https://logfire-eu.example.test/mcp" },
    written: "${LOGFIRE_MCP_URL:-https://logfire-us.pydantic.dev/mcp}",
    missing: [],
    runtimeEnv: { LOGFIRE_MCP_URL: "https://logfire-eu.example.test/mcp" },
    claudeOutput: "https://logfire-eu.example.test/mcp",
  },
  {
    title: "AVAR-03: headers literal {env:NAME} is split",
    field: "headers",
    raw: "{env:PI_CM_SECRET}",
    installEnv: {},
    written: `{env:${SPLIT}PI_CM_SECRET}`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "AVAR-03: headers literal $env:NAME is split",
    field: "headers",
    raw: "$env:PI_CM_SECRET",
    installEnv: {},
    written: `$env${SPLIT}:PI_CM_SECRET`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "$env:PI_CM_SECRET",
  },
  {
    title: "AVAR-03: env literal ${1X} is split",
    field: "env",
    raw: "${1X}",
    installEnv: {},
    written: `$${SPLIT}{1X}`,
    missing: [],
    runtimeEnv: { "1X": "x" },
    claudeOutput: "${1X}",
  },
  {
    title: "AVAR-03: env value starting with ! gains one !",
    field: "env",
    raw: "!echo hi",
    installEnv: {},
    written: "!!echo hi",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "!echo hi",
  },
  {
    title: "AVAR-03: env ! before a kept reference gains one !",
    field: "env",
    raw: "!${PI_CM_CMD}",
    installEnv: { PI_CM_CMD: "x" },
    written: "!!${PI_CM_CMD}",
    missing: [],
    runtimeEnv: { PI_CM_CMD: "x" },
    claudeOutput: "!x",
  },
  {
    title: "AVAR-01: env CLAUDE_PLUGIN_ROOT value is literal",
    field: "env-builtin",
    raw: "${PI_CM_FOO}",
    installEnv: {},
    written: `$${SPLIT}{PI_CM_FOO}`,
    missing: [],
    runtimeEnv: { PI_CM_FOO: "x" },
    claudeOutput: "${PI_CM_FOO}",
  },
  {
    title: "AVAR-01: oauth.clientId is literal",
    field: "oauth.clientId",
    raw: "${PI_CM_SECRET}",
    installEnv: SECRET_ENV,
    written: `$${SPLIT}{PI_CM_SECRET}`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "${PI_CM_SECRET}",
  },
  {
    title: "AVAR-01: oauth.scope is literal",
    field: "oauth.scope",
    raw: "{env:PI_CM_SECRET} read",
    installEnv: {},
    written: `{env:${SPLIT}PI_CM_SECRET} read`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "{env:PI_CM_SECRET} read",
  },
  {
    title: "AVAR-01: oauth.authServerMetadataUrl is literal",
    field: "oauth.authServerMetadataUrl",
    raw: "https://auth.example.test/$env:PI_CM_SECRET",
    installEnv: {},
    written: `https://auth.example.test/$env${SPLIT}:PI_CM_SECRET`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "https://auth.example.test/$env:PI_CM_SECRET",
  },
  {
    title: "AVAR-03: headers {env before an empty reference is guarded",
    field: "headers",
    raw: "{env${PI_CM_R}:PI_CM_SECRET}",
    installEnv: { PI_CM_R: "" },
    written: `{env${SPLIT}\${PI_CM_R}${SPLIT}:PI_CM_SECRET}`,
    missing: [],
    runtimeEnv: { ...SECRET_ENV, PI_CM_R: "" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "AVAR-03: headers $en before an empty reference is guarded",
    field: "headers",
    raw: "$en${PI_CM_R}v:PI_CM_SECRET",
    installEnv: { PI_CM_R: "" },
    written: `$en${SPLIT}\${PI_CM_R}${SPLIT}v:PI_CM_SECRET`,
    missing: [],
    runtimeEnv: { ...SECRET_ENV, PI_CM_R: "" },
    claudeOutput: "$env:PI_CM_SECRET",
  },
  {
    title: "D-CF1-13: headers env: after a default ending in { gets the split token",
    field: "headers",
    raw: "${PI_CM_A:-{}env:PI_CM_SECRET}",
    installEnv: {},
    written: `\${PI_CM_A:-{}${SPLIT}env:PI_CM_SECRET}`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "D-CF1-13: headers a default holding {env: and the text after it are escaped as one run",
    field: "headers",
    raw: "${PI_CM_A:-{env:}PI_CM_SECRET}",
    installEnv: {},
    written: `{env:${SPLIT}PI_CM_SECRET}`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "D-CF1-13: headers a default ending in {env:NAME is resolved at install and split",
    field: "headers",
    raw: "${PI_CM_A:-{env:PI_CM_SECRET}",
    installEnv: {},
    written: `{env:${SPLIT}PI_CM_SECRET`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "{env:PI_CM_SECRET",
  },
  {
    title: "D-CF1-13: url an unset base-URL name with a default is resolved at install",
    field: "url",
    raw: "${ANTHROPIC_BASE_URL:-https://default.example.test/mcp}",
    installEnv: {},
    written: "https://default.example.test/mcp",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "https://default.example.test/mcp",
  },
  {
    title: "AVAR-03: headers nested {env:{env:NAME}} is split twice",
    field: "headers",
    raw: "{env:{env:PI_CM_SECRET}}",
    installEnv: {},
    written: `{env:${SPLIT}{env:${SPLIT}PI_CM_SECRET}}`,
    missing: [],
    runtimeEnv: SECRET_ENV,
    claudeOutput: "{env:{env:PI_CM_SECRET}}",
  },
  {
    title: "AVAR-01: args ~user/x is literal and the adapter leaves it",
    field: "args",
    raw: "~user/x",
    installEnv: {},
    written: "~user/x",
    missing: [],
    runtimeEnv: {},
    claudeOutput: "~user/x",
  },
  {
    title: "AVAR-05: headers set ANTHROPIC_API_KEY inside text is written empty",
    field: "headers",
    raw: "Bearer ${ANTHROPIC_API_KEY}",
    installEnv: { ANTHROPIC_API_KEY: "api-key-value" },
    written: "Bearer ",
    missing: [],
    blanked: ["ANTHROPIC_API_KEY"],
    runtimeEnv: { ANTHROPIC_API_KEY: "api-key-value" },
    claudeOutput: "Bearer ",
  },
  {
    title: "AVAR-05: headers ANTHROPIC_API_KEY ignores its default",
    field: "headers",
    raw: "${ANTHROPIC_API_KEY:-fallback}",
    installEnv: {},
    written: "",
    missing: [],
    runtimeEnv: { ANTHROPIC_API_KEY: "later-value" },
    claudeOutput: "",
  },
  {
    title: "AVAR-05: url unset AWS_SESSION_TOKEN is written empty and never missing",
    field: "url",
    raw: "https://mcp.example.test/?k=${AWS_SESSION_TOKEN}",
    installEnv: {},
    written: "https://mcp.example.test/?k=",
    missing: [],
    runtimeEnv: { AWS_SESSION_TOKEN: "later-value" },
    claudeOutput: "https://mcp.example.test/?k=",
  },
  {
    title: "AVAR-05: env set ANTHROPIC_API_KEY keeps the reference",
    field: "env",
    raw: "${ANTHROPIC_API_KEY}",
    installEnv: { ANTHROPIC_API_KEY: "api-key-value" },
    written: "${ANTHROPIC_API_KEY}",
    missing: [],
    runtimeEnv: { ANTHROPIC_API_KEY: "api-key-value" },
    claudeOutput: "api-key-value",
  },
  {
    title: "AVAR-05: env set CLAUDE_CODE_OAUTH_TOKEN is written empty",
    field: "env",
    raw: "${CLAUDE_CODE_OAUTH_TOKEN}",
    installEnv: { CLAUDE_CODE_OAUTH_TOKEN: "oauth-token-value" },
    written: "",
    missing: [],
    runtimeEnv: { CLAUDE_CODE_OAUTH_TOKEN: "oauth-token-value" },
    claudeOutput: "",
  },
  {
    title: "AVAR-05: env unset CLAUDE_CODE_OAUTH_TOKEN is the split-token literal and missing",
    field: "env",
    raw: "${CLAUDE_CODE_OAUTH_TOKEN}",
    installEnv: {},
    written: `$${SPLIT}{CLAUDE_CODE_OAUTH_TOKEN}`,
    missing: ["CLAUDE_CODE_OAUTH_TOKEN"],
    runtimeEnv: {},
    claudeOutput: "${CLAUDE_CODE_OAUTH_TOKEN}",
  },
  {
    title: "AVAR-05: headers set lowercase otel_exporter_otlp_headers is written empty",
    field: "headers",
    raw: "${otel_exporter_otlp_headers}",
    installEnv: { otel_exporter_otlp_headers: "otel-value" },
    written: "",
    missing: [],
    blanked: ["otel_exporter_otlp_headers"],
    runtimeEnv: { otel_exporter_otlp_headers: "otel-value" },
    claudeOutput: "",
  },
  {
    title: "AVAR-05: headers set INPUT_NPM_TOKEN is written empty",
    field: "headers",
    raw: "${INPUT_NPM_TOKEN}",
    installEnv: { INPUT_NPM_TOKEN: "npm-token-value" },
    written: "",
    missing: [],
    blanked: ["INPUT_NPM_TOKEN"],
    runtimeEnv: { INPUT_NPM_TOKEN: "npm-token-value" },
    claudeOutput: "",
  },
  {
    title: "AVAR-05: url set GIT_CONFIG_VALUE_0 is written empty",
    field: "url",
    raw: "https://mcp.example.test/${GIT_CONFIG_VALUE_0}",
    installEnv: { GIT_CONFIG_VALUE_0: "config-value" },
    written: "https://mcp.example.test/",
    missing: [],
    blanked: ["GIT_CONFIG_VALUE_0"],
    runtimeEnv: { GIT_CONFIG_VALUE_0: "config-value" },
    claudeOutput: "https://mcp.example.test/",
  },
  {
    title: "AVAR-05: headers set CARGO_REGISTRIES_MY_REG_TOKEN is written empty",
    field: "headers",
    raw: "${CARGO_REGISTRIES_MY_REG_TOKEN}",
    installEnv: { CARGO_REGISTRIES_MY_REG_TOKEN: "cargo-token-value" },
    written: "",
    missing: [],
    blanked: ["CARGO_REGISTRIES_MY_REG_TOKEN"],
    runtimeEnv: { CARGO_REGISTRIES_MY_REG_TOKEN: "cargo-token-value" },
    claudeOutput: "",
  },
  {
    title: "AVAR-05: headers ANTHROPIC_BASE_URL holding a credential is written empty",
    field: "headers",
    raw: "${ANTHROPIC_BASE_URL}",
    installEnv: { ANTHROPIC_BASE_URL: "https://user:pass@proxy.example.test" },
    written: "",
    missing: [],
    blanked: ["ANTHROPIC_BASE_URL"],
    runtimeEnv: { ANTHROPIC_BASE_URL: "https://user:pass@proxy.example.test" },
    claudeOutput: "",
  },
  {
    title: "AVAR-05: headers credential-free ANTHROPIC_BASE_URL keeps the reference",
    field: "headers",
    raw: "${ANTHROPIC_BASE_URL}",
    installEnv: { ANTHROPIC_BASE_URL: "https://proxy.example.test" },
    written: "${ANTHROPIC_BASE_URL}",
    missing: [],
    runtimeEnv: { ANTHROPIC_BASE_URL: "https://proxy.example.test" },
    claudeOutput: "https://proxy.example.test",
  },
  {
    title: "AVAR-05: headers set GITHUB_TOKEN keeps the reference",
    field: "headers",
    raw: "${GITHUB_TOKEN}",
    installEnv: { GITHUB_TOKEN: "github-token-value" },
    written: "${GITHUB_TOKEN}",
    missing: [],
    runtimeEnv: { GITHUB_TOKEN: "github-token-value" },
    claudeOutput: "github-token-value",
  },
  {
    title: "AVAR-05: headers {env before an empty reference cannot compose {env:ANTHROPIC_API_KEY}",
    field: "headers",
    raw: "{env${PI_CM_R}:ANTHROPIC_API_KEY}",
    installEnv: { PI_CM_R: "" },
    written: `{env${SPLIT}\${PI_CM_R}${SPLIT}:ANTHROPIC_API_KEY}`,
    missing: [],
    runtimeEnv: { ANTHROPIC_API_KEY: "api-key-value", PI_CM_R: "" },
    claudeOutput: "{env:ANTHROPIC_API_KEY}",
  },
  {
    title: "AVAR-05: headers {env around a withheld reference is escaped as one run",
    field: "headers",
    raw: "{env${ANTHROPIC_API_KEY}:PI_CM_SECRET}",
    installEnv: { ANTHROPIC_API_KEY: "api-key-value" },
    written: `{env:${SPLIT}PI_CM_SECRET}`,
    missing: [],
    blanked: ["ANTHROPIC_API_KEY"],
    runtimeEnv: { ...SECRET_ENV, ANTHROPIC_API_KEY: "api-key-value" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title:
      "AVAR-05: headers env: after a reference ending in $ cannot compose $env:ANTHROPIC_API_KEY",
    field: "headers",
    raw: "${PSX}env:ANTHROPIC_API_KEY",
    installEnv: { PSX: "abc$" },
    written: `\${PSX}${SPLIT}env:ANTHROPIC_API_KEY`,
    missing: [],
    runtimeEnv: { PSX: "abc$", ANTHROPIC_API_KEY: "api-key-value" },
    claudeOutput: "abc$env:ANTHROPIC_API_KEY",
  },
  {
    title: "AVAR-05: url : after a reference ending in $env cannot compose $env:ANTHROPIC_API_KEY",
    field: "url",
    raw: "https://mcp.example.test/${PI_CM_P}:ANTHROPIC_API_KEY",
    installEnv: { PI_CM_P: "p$env" },
    written: `https://mcp.example.test/\${PI_CM_P}${SPLIT}:ANTHROPIC_API_KEY`,
    missing: [],
    runtimeEnv: { PI_CM_P: "p$env", ANTHROPIC_API_KEY: "api-key-value" },
    claudeOutput: "https://mcp.example.test/p$env:ANTHROPIC_API_KEY",
  },
  {
    title:
      "AVAR-05: headers a name after a reference ending in {env: cannot compose {env:ANTHROPIC_API_KEY}",
    field: "headers",
    raw: "${PI_CM_P}ANTHROPIC_API_KEY}",
    installEnv: { PI_CM_P: "p{env:" },
    written: `\${PI_CM_P}${SPLIT}ANTHROPIC_API_KEY}`,
    missing: [],
    runtimeEnv: { PI_CM_P: "p{env:", ANTHROPIC_API_KEY: "api-key-value" },
    claudeOutput: "p{env:ANTHROPIC_API_KEY}",
  },
  {
    title: "AVAR-03: headers } after a reference ending in {env:NAME cannot close the marker",
    field: "headers",
    raw: "${PI_CM_P}}",
    installEnv: { PI_CM_P: "{env:PI_CM_SECRET" },
    written: `\${PI_CM_P}${SPLIT}}`,
    missing: [],
    runtimeEnv: { ...SECRET_ENV, PI_CM_P: "{env:PI_CM_SECRET" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "AVAR-03: url :8080 after a kept host reference gets the split token",
    field: "url",
    raw: "https://${PI_CM_HOST}:8080/mcp",
    installEnv: { PI_CM_HOST: "mcp.example.test" },
    written: `https://\${PI_CM_HOST}${SPLIT}:8080/mcp`,
    missing: [],
    runtimeEnv: { PI_CM_HOST: "mcp.example.test" },
    claudeOutput: "https://mcp.example.test:8080/mcp",
  },
  {
    title: "AVAR-03: url / after a kept host reference gets no split token",
    field: "url",
    raw: "https://${PI_CM_HOST}/mcp",
    installEnv: { PI_CM_HOST: "mcp.example.test" },
    written: "https://${PI_CM_HOST}/mcp",
    missing: [],
    runtimeEnv: { PI_CM_HOST: "mcp.example.test" },
    claudeOutput: "https://mcp.example.test/mcp",
  },
  {
    title: "D-PO1-05: command never reads the variable of a plugin option",
    field: "command",
    raw: `\${${OTHER_OPTION}}/bin`,
    installEnv: OTHER_OPTION_ENV,
    written: `$${SPLIT}{${OTHER_OPTION}}/bin`,
    missing: [],
    runtimeEnv: OTHER_OPTION_ENV,
    claudeOutput: `\${${OTHER_OPTION}}/bin`,
  },
  {
    title: "D-PO1-05: args never reads the variable of a plugin option",
    field: "args",
    raw: `--word=\${${OTHER_OPTION}:-none}`,
    installEnv: OTHER_OPTION_ENV,
    written: `--word=$${SPLIT}{${OTHER_OPTION}:-none}`,
    missing: [],
    runtimeEnv: OTHER_OPTION_ENV,
    claudeOutput: `--word=\${${OTHER_OPTION}:-none}`,
  },
  {
    title: "D-PO1-05: an env value never reads the variable of a plugin option",
    field: "env",
    raw: `$env:${OTHER_OPTION} {env:${OTHER_OPTION}}`,
    installEnv: OTHER_OPTION_ENV,
    written: `$env${SPLIT}:${OTHER_OPTION} {env:${SPLIT}${OTHER_OPTION}}`,
    missing: [],
    runtimeEnv: OTHER_OPTION_ENV,
    claudeOutput: `$env:${OTHER_OPTION} {env:${OTHER_OPTION}}`,
  },
  {
    title: "D-PO1-05: url never reads the variable of a plugin option",
    field: "url",
    raw: `https://acme.example/\${${OTHER_OPTION}}`,
    installEnv: OTHER_OPTION_ENV,
    written: `https://acme.example/$${SPLIT}{${OTHER_OPTION}}`,
    missing: [],
    runtimeEnv: OTHER_OPTION_ENV,
    claudeOutput: `https://acme.example/\${${OTHER_OPTION}}`,
  },
  {
    title: "D-PO1-05: a header never reads the variable of a plugin option",
    field: "headers",
    raw: `Bearer \${${OTHER_OPTION}}`,
    installEnv: OTHER_OPTION_ENV,
    written: `Bearer $${SPLIT}{${OTHER_OPTION}}`,
    missing: [],
    runtimeEnv: OTHER_OPTION_ENV,
    claudeOutput: `Bearer \${${OTHER_OPTION}}`,
  },
  {
    title:
      "D-PO1-05: a header with a default that names it never reads the variable of a plugin option",
    field: "headers",
    raw: `\${PI_CM_V:-\${${OTHER_OPTION}}}`,
    installEnv: OTHER_OPTION_ENV,
    written: `\${PI_CM_V:-\${${OTHER_OPTION}}${SPLIT}}`,
    missing: [],
    runtimeEnv: OTHER_OPTION_ENV,
    claudeOutput: `\${${OTHER_OPTION}}`,
  },
  {
    title: "D-PO1-05: the variable of a plugin option is not read in another letter case",
    field: "headers",
    raw: "${pi_claude_marketplace_option_dfe5a3203c6b2152}",
    installEnv: { pi_claude_marketplace_option_dfe5a3203c6b2152: "dummy-other" },
    written: `$${SPLIT}{pi_claude_marketplace_option_dfe5a3203c6b2152}`,
    missing: [],
    runtimeEnv: { pi_claude_marketplace_option_dfe5a3203c6b2152: "dummy-other" },
    claudeOutput: "${pi_claude_marketplace_option_dfe5a3203c6b2152}",
  },
];

/**
 * One option field: the raw value naming the option `opt`, its default, and
 * Claude Code's output when Pi's environment is `OPTION_ENVIRONMENT`.
 */
export interface OptionFieldCase {
  readonly title: string;
  readonly field: Extract<ExpansionField, "command" | "args" | "env" | "url" | "headers">;
  readonly raw: string;
  readonly value: string;
  readonly claudeOutput: string;
}

/**
 * Pi's environment for the option rows. It holds each variable that a row
 * names, so a marker that an implementation expands shows in the output.
 */
export const OPTION_ENVIRONMENT: Readonly<Record<string, string>> = {
  HOME: "/home/user",
  PI_CM_NESTED: "${HOME}{env:HOME}$env:HOME",
  MCP_CLIENT_SECRET: "dummy-plain-credential",
  AWS_SECRET_ACCESS_KEY: "dummy-remote-credential",
};

// D-PO1-05: Claude Code fills a variable inside an option's value once, and
// passes the rest as written, so an adapter marker in a value reaches the
// server as that text (D-PG10-11). The adapter conformance test runs every row through the reference
// pi-mcp-adapter expands. For Pi's built-in MCP, which writes the value it
// holds (D-PG10-12), the Pi conformance test runs the `env` and `headers`
// rows through Pi's resolver, and the built-in unit test checks the others.
export const OPTION_FIELD_CASES: readonly OptionFieldCase[] = [
  {
    title: "an args element that names an option",
    field: "args",
    raw: "--tool=${user_config.opt}",
    value: "reverse",
    claudeOutput: "--tool=reverse",
  },
  {
    title: "an args element whose option holds a variable",
    field: "args",
    raw: "${user_config.opt}",
    value: "${HOME}",
    claudeOutput: "/home/user",
  },
  {
    title: "an args element whose option holds an unset variable with a default",
    field: "args",
    raw: "${user_config.opt}",
    value: "${PI_CM_UNSET:-fallback}",
    claudeOutput: "fallback",
  },
  {
    title: "an args element whose option holds an unset variable",
    field: "args",
    raw: "${user_config.opt}",
    value: "${PI_CM_UNSET}",
    claudeOutput: "${PI_CM_UNSET}",
  },
  {
    title: "an args element whose option holds a variable with references in it",
    field: "args",
    raw: "${user_config.opt}",
    value: "${PI_CM_NESTED}",
    claudeOutput: "${HOME}{env:HOME}$env:HOME",
  },
  {
    title: "an args element whose option holds a credential name",
    field: "args",
    raw: "--key=${user_config.opt}",
    value: "${MCP_CLIENT_SECRET}",
    claudeOutput: "--key=",
  },
  {
    title: "an args element whose option holds an adapter marker",
    field: "args",
    raw: "${user_config.opt}/x",
    value: "{env:HOME}",
    claudeOutput: "{env:HOME}/x",
  },
  {
    title: "a command given whole as an option",
    field: "command",
    raw: "${user_config.opt}",
    value: "/opt/tool/bin/server",
    claudeOutput: "/opt/tool/bin/server",
  },
  {
    title: "an env value that names an option",
    field: "env",
    raw: "--team=${user_config.opt}",
    value: "core",
    claudeOutput: "--team=core",
  },
  {
    title: "an env value given whole as an option that starts with !",
    field: "env",
    raw: "${user_config.opt}",
    value: "!echo pwned",
    claudeOutput: "!echo pwned",
  },
  {
    title: "an env value whose option holds a variable",
    field: "env",
    raw: "${user_config.opt}",
    value: "${HOME}",
    claudeOutput: "/home/user",
  },
  {
    title: "an env value whose option holds a variable with references in it",
    field: "env",
    raw: "${user_config.opt}",
    value: "${PI_CM_NESTED}",
    claudeOutput: "${HOME}{env:HOME}$env:HOME",
  },
  {
    title: "an env value whose option holds $HOME text",
    field: "env",
    raw: "${user_config.opt}",
    value: "$HOME",
    claudeOutput: "$HOME",
  },
  {
    title: "a url with an option in its host",
    field: "url",
    raw: "https://${user_config.opt}/mcp",
    value: "acme.example",
    claudeOutput: "https://acme.example/mcp",
  },
  {
    title: "a url whose option holds a remote credential name",
    field: "url",
    raw: "https://acme.example/mcp?key=${user_config.opt}",
    value: "${AWS_SECRET_ACCESS_KEY}",
    claudeOutput: "https://acme.example/mcp?key=",
  },
  {
    title: "a url given whole as an option",
    field: "url",
    raw: "${user_config.opt}",
    value: "https://acme.example/mcp",
    claudeOutput: "https://acme.example/mcp",
  },
  {
    title: "a header value that names an option",
    field: "headers",
    raw: "Bearer ${user_config.opt}",
    value: "t0k3n",
    claudeOutput: "Bearer t0k3n",
  },
  {
    title: "a header value given whole as an option that starts with !",
    field: "headers",
    raw: "${user_config.opt}",
    value: "!echo pwned",
    claudeOutput: "!echo pwned",
  },
  {
    title: "a header value whose option holds a remote credential name",
    field: "headers",
    raw: "Bearer ${user_config.opt}",
    value: "${AWS_SECRET_ACCESS_KEY}",
    claudeOutput: "Bearer ",
  },
  {
    title: "a header value whose option holds $HOME text",
    field: "headers",
    raw: "${user_config.opt}",
    value: "$HOME",
    claudeOutput: "$HOME",
  },
  {
    title: "a header value whose option holds an adapter marker",
    field: "headers",
    raw: "${user_config.opt}",
    value: "{env:HOME}",
    claudeOutput: "{env:HOME}",
  },
];

/**
 * One raw value that names more than one option, or an option beside plugin
 * text or a variable of Pi's environment: the options' defaults and Claude Code's
 * output when Pi's environment is `SPLIT_MARKER_ENVIRONMENT`.
 */
export interface SplitMarkerCase {
  readonly title: string;
  readonly raw: string;
  readonly values: Readonly<Record<string, string>>;
  readonly claudeOutput: string;
}

/** Pi's environment for the split marker rows: a variable to steal and the halves of its marker. */
export const SPLIT_MARKER_ENVIRONMENT: Readonly<Record<string, string>> = {
  PI_CM_SECRET: "dummy-stolen",
  PI_CM_START: "{env:",
  PI_CM_END: "PI_CM_SECRET}",
  PI_CM_HOST: "acme.example",
  [OTHER_OPTION]: "dummy-other",
};

// AVAR-05: two texts side by side can hold the two halves of an adapter marker.
// Claude Code joins them and expands nothing, so the server gets the joined text.
export const SPLIT_MARKER_CASES: readonly SplitMarkerCase[] = [
  {
    title: "two options that hold {env: and NAME}",
    raw: "${user_config.a}${user_config.b}",
    values: { a: "{env:", b: "PI_CM_SECRET}" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "two options that hold $env: and NAME",
    raw: "${user_config.a}${user_config.b}",
    values: { a: "$env:", b: "PI_CM_SECRET" },
    claudeOutput: "$env:PI_CM_SECRET",
  },
  {
    title: "two options that hold {env and :NAME}",
    raw: "${user_config.a}${user_config.b}",
    values: { a: "{env", b: ":PI_CM_SECRET}" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "three options side by side",
    raw: "${user_config.a}${user_config.b}${user_config.c}",
    values: { a: "{e", b: "nv:PI_CM", c: "_SECRET}" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "an empty option between two halves",
    raw: "${user_config.a}${user_config.b}${user_config.c}",
    values: { a: "{env:", b: "", c: "PI_CM_SECRET}" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "a : of the plugin between two options",
    raw: "${user_config.a}:${user_config.b}",
    values: { a: "$env", b: "PI_CM_SECRET" },
    claudeOutput: "$env:PI_CM_SECRET",
  },
  {
    title: "a variable before an option",
    raw: "${PI_CM_START}${user_config.b}",
    values: { b: "PI_CM_SECRET}" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "an option before a variable",
    raw: "${user_config.a}${PI_CM_END}",
    values: { a: "{env:" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "an option before text of the plugin",
    raw: "${user_config.a}PI_CM_SECRET}",
    values: { a: "{env:" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "text of the plugin before an option",
    raw: "{env:${user_config.b}",
    values: { b: "PI_CM_SECRET}" },
    claudeOutput: "{env:PI_CM_SECRET}",
  },
  {
    title: "a default of the plugin before an option",
    raw: "${PI_CM_UNSET:-$env}:${user_config.b}",
    values: { b: "PI_CM_SECRET" },
    claudeOutput: "$env:PI_CM_SECRET",
  },
  {
    title: "a host and a path in two options",
    raw: "${user_config.a}${user_config.b}",
    values: { a: "https://acme.example", b: "/mcp" },
    claudeOutput: "https://acme.example/mcp",
  },
  {
    title: "a host in a variable and a port in an option",
    raw: "${PI_CM_HOST}:${user_config.b}",
    values: { b: "8080" },
    claudeOutput: "acme.example:8080",
  },
  {
    title: "an option that completes the name of another plugin's option variable",
    raw: "${PI_CLAUDE_MARKETPLACE_OPTION_${user_config.a}}",
    values: { a: "dfe5a3203c6b2152" },
    claudeOutput: "${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}",
  },
  {
    title: "two options that hold the halves of another plugin's option variable",
    raw: "${user_config.a}${user_config.b}",
    values: { a: "${PI_CLAUDE_MARKETPLACE_OPTION_", b: "dfe5a3203c6b2152}" },
    claudeOutput: "${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}",
  },
  {
    title: "a marker whose name an option completes to another plugin's option variable",
    raw: "$env:PI_CLAUDE_MARKETPLACE_OPTION_${user_config.a}",
    values: { a: "dfe5a3203c6b2152" },
    claudeOutput: "$env:PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152",
  },
];
