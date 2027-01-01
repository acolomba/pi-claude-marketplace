import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  expandClaudeValue,
  mcpOptionBlock,
  isPlainSegment,
  isServerSecret,
  directOptionKeys,
  runsFromMemory,
  scanClaudeServerVariables,
  serverOptionKeys,
  serverSecretsOf,
} from "../../extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts";
import { resolveOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type {
  ClaudeBuiltins,
  ClaudeEnv,
  ExpandedValue,
  FieldClass,
  McpOptionBlock,
  McpOptionPass,
  ServerVariableScan,
} from "../../extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts";
import type { ResolvedOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";

interface ExpansionRow {
  readonly title: string;
  readonly raw: string;
  readonly fieldClass: FieldClass;
  readonly env: ClaudeEnv;
  readonly builtins: ClaudeBuiltins;
  readonly expanded: ExpandedValue;
}

const PROJECT: ClaudeBuiltins = {
  pluginRoot: "/plugins/acme",
  pluginData: "/data/mp/acme",
  projectDir: "/work/project",
};

const USER: ClaudeBuiltins = { ...PROJECT, projectDir: undefined };

const ROWS: readonly ExpansionRow[] = [
  {
    title: "AVAR-01: replaces ${CLAUDE_PLUGIN_ROOT} with the plugin root",
    raw: "${CLAUDE_PLUGIN_ROOT}/bin",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "/plugins/acme/bin" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "AVAR-01: replaces ${CLAUDE_PLUGIN_DATA} with the data path",
    raw: "${CLAUDE_PLUGIN_DATA}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: { segments: [{ kind: "text", text: "/data/mp/acme" }], missing: [], withheld: [] },
  },
  {
    title: "AVAR-01: replaces ${CLAUDE_PROJECT_DIR} with the project root at project scope",
    raw: "${CLAUDE_PROJECT_DIR}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: { segments: [{ kind: "text", text: "/work/project" }], missing: [], withheld: [] },
  },
  {
    title: "AVAR-01: keeps ${CLAUDE_PROJECT_DIR} at user scope and never reports it missing",
    raw: "${CLAUDE_PROJECT_DIR}",
    fieldClass: "plain",
    env: {},
    builtins: USER,
    expanded: {
      segments: [{ kind: "ref", name: "CLAUDE_PROJECT_DIR" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "D-CF1-13: ${CLAUDE_PROJECT_DIR:-x} at user scope follows the ordinary rule",
    raw: "${CLAUDE_PROJECT_DIR:-x}",
    fieldClass: "plain",
    env: {},
    builtins: USER,
    expanded: {
      segments: [{ kind: "ref", name: "CLAUDE_PROJECT_DIR", fallback: "x" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "D-CF1-13: ${CLAUDE_PLUGIN_ROOT:-x} is an ordinary variable",
    raw: "${CLAUDE_PLUGIN_ROOT:-x}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "CLAUDE_PLUGIN_ROOT", fallback: "x" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "AVAR-01: the data pass expands ${CLAUDE_PLUGIN_DATA} inside the plugin root",
    raw: "${CLAUDE_PLUGIN_ROOT}",
    fieldClass: "plain",
    env: {},
    builtins: { ...PROJECT, pluginRoot: "${CLAUDE_PLUGIN_DATA}/root" },
    expanded: {
      segments: [{ kind: "text", text: "/data/mp/acme/root" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "AVAR-02: a ${CLAUDE_PROJECT_DIR} the data pass inserts at project scope is ordinary",
    raw: "${CLAUDE_PLUGIN_DATA}",
    fieldClass: "plain",
    env: {},
    builtins: { ...PROJECT, pluginData: "${CLAUDE_PROJECT_DIR}" },
    expanded: {
      segments: [{ kind: "ref", name: "CLAUDE_PROJECT_DIR" }],
      missing: ["CLAUDE_PROJECT_DIR"],
      withheld: [],
    },
  },
  {
    title: "AVAR-02: the rule scans builtin output for a set variable",
    raw: "${CLAUDE_PLUGIN_ROOT}/bin",
    fieldClass: "plain",
    env: { PI_CM_HOME: "home-value" },
    builtins: { ...PROJECT, pluginRoot: "/home/${PI_CM_HOME}/acme" },
    expanded: {
      segments: [
        { kind: "text", text: "/home/" },
        { kind: "ref", name: "PI_CM_HOME" },
        { kind: "text", text: "/acme/bin" },
      ],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "AVAR-01: inserts a builtin path holding replacement patterns literally",
    raw: "${CLAUDE_PLUGIN_ROOT}",
    fieldClass: "plain",
    env: {},
    builtins: { ...PROJECT, pluginRoot: "/p/$&-$1" },
    expanded: { segments: [{ kind: "text", text: "/p/$&-$1" }], missing: [], withheld: [] },
  },
  {
    title: "AVAR-02: a set variable stays a reference",
    raw: "${PI_CM_V}",
    fieldClass: "plain",
    env: { PI_CM_V: "set-value" },
    builtins: PROJECT,
    expanded: { segments: [{ kind: "ref", name: "PI_CM_V" }], missing: [], withheld: [] },
  },
  {
    title: "AVAR-02: a variable set to the empty string counts as set",
    raw: "${PI_CM_V}",
    fieldClass: "plain",
    env: { PI_CM_V: "" },
    builtins: PROJECT,
    expanded: { segments: [{ kind: "ref", name: "PI_CM_V" }], missing: [], withheld: [] },
  },
  {
    title: "AVAR-02: an unset variable stays a reference and is reported missing",
    raw: "${PI_CM_V}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: { segments: [{ kind: "ref", name: "PI_CM_V" }], missing: ["PI_CM_V"], withheld: [] },
  },
  {
    title: "AVAR-02: an own property holding undefined reads as unset",
    raw: "${PI_CM_V}",
    fieldClass: "plain",
    env: { PI_CM_V: undefined },
    builtins: PROJECT,
    expanded: { segments: [{ kind: "ref", name: "PI_CM_V" }], missing: ["PI_CM_V"], withheld: [] },
  },
  ...[
    { title: "set", env: { PI_CM_LEVEL: "warn" } },
    { title: "set to the empty string", env: { PI_CM_LEVEL: "" } },
    { title: "unset", env: {} },
  ].map(({ title, env }): ExpansionRow => ({
    title: `D-CF1-13: a variable ${title} at install keeps its default for the adapter`,
    raw: "${PI_CM_LEVEL:-info}",
    fieldClass: "plain",
    env,
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "PI_CM_LEVEL", fallback: "info" }],
      missing: [],
      withheld: [],
    },
  })),
  {
    title: "VER-05: an unset variable with an empty default keeps the empty default",
    raw: "${PI_CM_V:-}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "PI_CM_V", fallback: "" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "VER-05: a default of spaces is kept unchanged",
    raw: "${PI_CM_V:-   }",
    fieldClass: "remote",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "PI_CM_V", fallback: "   " }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "VER-05: a non-ASCII default is kept as the same code units",
    raw: "${PI_CM_V:-caf\u00e9 \u{1F600}}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "PI_CM_V", fallback: "caf\u00e9 \u{1F600}" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "D-CF1-13: a default holding ${X is the default and is never scanned again",
    raw: "${PI_CM_V:-${PI_CM_X}}",
    fieldClass: "plain",
    env: { PI_CM_X: "set-value" },
    builtins: PROJECT,
    expanded: {
      segments: [
        { kind: "ref", name: "PI_CM_V", fallback: "${PI_CM_X" },
        { kind: "text", text: "}" },
      ],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "D-CF1-13: an unset variable whose default holds {env: becomes the default text",
    raw: "${PI_CM_V:-{env:PI_CM_X}}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [
        { kind: "text", text: "{env:PI_CM_X" },
        { kind: "text", text: "}" },
      ],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "D-CF1-13: an unset variable whose default ends in {env:NAME becomes the default text",
    raw: "${PI_CM_V:-{env:PI_CM_SECRET}",
    fieldClass: "remote",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "{env:PI_CM_SECRET" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "D-CF1-13: a remote unset base-URL name with a default becomes the default text",
    raw: "${ANTHROPIC_BASE_URL:-https://default.example.test}",
    fieldClass: "remote",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "https://default.example.test" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title:
      "D-CF1-13: a remote credential-free base-URL name with a default stays a plain reference",
    raw: "${ANTHROPIC_BASE_URL:-https://default.example.test}",
    fieldClass: "remote",
    env: { ANTHROPIC_BASE_URL: "https://proxy.example.test" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "ANTHROPIC_BASE_URL" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "D-CF1-13: a plain base-URL name keeps its default for the adapter",
    raw: "${ANTHROPIC_BASE_URL:-https://default.example.test}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [
        { kind: "ref", name: "ANTHROPIC_BASE_URL", fallback: "https://default.example.test" },
      ],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "D-CF1-13: a set variable whose default holds $env: stays a plain reference",
    raw: "${PI_CM_V:-$env:HOME}",
    fieldClass: "plain",
    env: { PI_CM_V: "set-value" },
    builtins: PROJECT,
    expanded: { segments: [{ kind: "ref", name: "PI_CM_V" }], missing: [], withheld: [] },
  },
  {
    title: "D-CF1-13: an unset variable whose default holds $env: becomes the default text",
    raw: "${PI_CM_V:-$env:HOME}",
    fieldClass: "remote",
    env: {},
    builtins: PROJECT,
    expanded: { segments: [{ kind: "text", text: "$env:HOME" }], missing: [], withheld: [] },
  },
  ...["$PI_CM_V", "${1X}", "${A-B}", "${A:b}", "${user_config.KEY}", "$env:X", "{env:X}"].map(
    (raw): ExpansionRow => ({
      title: `AVAR-02: ${raw} is outside Claude's grammar and stays text with no option pass`,
      raw,
      fieldClass: "plain",
      env: { PI_CM_V: "set", A: "set", X: "set" },
      builtins: PROJECT,
      expanded: { segments: [{ kind: "text", text: raw }], missing: [], withheld: [] },
    }),
  ),
  ...(["plain", "remote"] as const).flatMap((fieldClass) =>
    ["${PI_CLAUDE_MARKETPLACE_OPTION_1f}", "${pi_claude_marketplace_option_1f:-x}"].map(
      (raw): ExpansionRow => ({
        title: `D-PO1-05: ${raw} in a ${fieldClass} field stays text and is never reported`,
        raw,
        fieldClass,
        env: {},
        builtins: PROJECT,
        expanded: { segments: [{ kind: "text", text: raw }], missing: [], withheld: [] },
      }),
    ),
  ),
  {
    title: "AVAR-02: the lookup is exact-case",
    raw: "${PI_CM_V}",
    fieldClass: "plain",
    env: { pi_cm_v: "set-value" },
    builtins: PROJECT,
    expanded: { segments: [{ kind: "ref", name: "PI_CM_V" }], missing: ["PI_CM_V"], withheld: [] },
  },
  {
    title: "AVAR-02: the lookup reads own properties only",
    raw: "${constructor}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "constructor" }],
      missing: ["constructor"],
      withheld: [],
    },
  },
  {
    title: "AVAR-02: adjacent references give two references",
    raw: "${PI_CM_A}${PI_CM_B}",
    fieldClass: "plain",
    env: { PI_CM_A: "a-value", PI_CM_B: "b-value" },
    builtins: PROJECT,
    expanded: {
      segments: [
        { kind: "ref", name: "PI_CM_A" },
        { kind: "ref", name: "PI_CM_B" },
      ],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "AVAR-02: a missing name used twice is reported twice",
    raw: "${PI_CM_V}/${PI_CM_V}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [
        { kind: "ref", name: "PI_CM_V" },
        { kind: "text", text: "/" },
        { kind: "ref", name: "PI_CM_V" },
      ],
      missing: ["PI_CM_V", "PI_CM_V"],
      withheld: [],
    },
  },
  {
    title: "AVAR-02: an empty value has no segments",
    raw: "",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: { segments: [], missing: [], withheld: [] },
  },
  {
    title: "AVAR-05: a remote set deny-listed reference inside text is withheld as empty text",
    raw: "Bearer ${ANTHROPIC_API_KEY}",
    fieldClass: "remote",
    env: { ANTHROPIC_API_KEY: "api-key-value" },
    builtins: PROJECT,
    expanded: {
      segments: [
        { kind: "text", text: "Bearer " },
        { kind: "text", text: "" },
      ],
      missing: [],
      withheld: [{ name: "ANTHROPIC_API_KEY", set: true }],
    },
  },
  {
    title: "AVAR-05: a remote unset deny-listed reference is empty text and never missing",
    raw: "Bearer ${ANTHROPIC_API_KEY}",
    fieldClass: "remote",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [
        { kind: "text", text: "Bearer " },
        { kind: "text", text: "" },
      ],
      missing: [],
      withheld: [{ name: "ANTHROPIC_API_KEY", set: false }],
    },
  },
  {
    title: "AVAR-05: a remote set deny-listed reference ignores its default",
    raw: "${ANTHROPIC_API_KEY:-x}",
    fieldClass: "remote",
    env: { ANTHROPIC_API_KEY: "api-key-value" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "" }],
      missing: [],
      withheld: [{ name: "ANTHROPIC_API_KEY", set: true }],
    },
  },
  {
    title: "AVAR-05: a remote unset deny-listed reference ignores its default",
    raw: "${ANTHROPIC_API_KEY:-x}",
    fieldClass: "remote",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "" }],
      missing: [],
      withheld: [{ name: "ANTHROPIC_API_KEY", set: false }],
    },
  },
  {
    title: "AVAR-05: remote membership reads the uppercase name",
    raw: "${anthropic_api_key}",
    fieldClass: "remote",
    env: { anthropic_api_key: "api-key-value" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "" }],
      missing: [],
      withheld: [{ name: "anthropic_api_key", set: true }],
    },
  },
  {
    title: "AVAR-05: a remote set GITHUB_TOKEN stays a reference",
    raw: "${GITHUB_TOKEN}",
    fieldClass: "remote",
    env: { GITHUB_TOKEN: "github-token-value" },
    builtins: PROJECT,
    expanded: { segments: [{ kind: "ref", name: "GITHUB_TOKEN" }], missing: [], withheld: [] },
  },
  {
    title: "AVAR-05: a remote name matching Claude's pattern is withheld",
    raw: "${GIT_CONFIG_VALUE_0}",
    fieldClass: "remote",
    env: { GIT_CONFIG_VALUE_0: "config-value" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "" }],
      missing: [],
      withheld: [{ name: "GIT_CONFIG_VALUE_0", set: true }],
    },
  },
  {
    title: "AVAR-05: a remote ANTHROPIC_BASE_URL whose value embeds a credential is withheld",
    raw: "${ANTHROPIC_BASE_URL}",
    fieldClass: "remote",
    env: { ANTHROPIC_BASE_URL: "https://user:pass@proxy.example.test" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "" }],
      missing: [],
      withheld: [{ name: "ANTHROPIC_BASE_URL", set: true }],
    },
  },
  {
    title: "AVAR-05: a remote credential-free ANTHROPIC_BASE_URL stays a reference",
    raw: "${ANTHROPIC_BASE_URL}",
    fieldClass: "remote",
    env: { ANTHROPIC_BASE_URL: "https://proxy.example.test" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "ANTHROPIC_BASE_URL" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "AVAR-05: a remote unset ANTHROPIC_BASE_URL stays a reference and is reported missing",
    raw: "${ANTHROPIC_BASE_URL}",
    fieldClass: "remote",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "ANTHROPIC_BASE_URL" }],
      missing: ["ANTHROPIC_BASE_URL"],
      withheld: [],
    },
  },
  {
    title: "AVAR-05: a remote name on no deny-list stays a reference",
    raw: "${PI_CM_V}",
    fieldClass: "remote",
    env: { PI_CM_V: "set-value" },
    builtins: PROJECT,
    expanded: { segments: [{ kind: "ref", name: "PI_CM_V" }], missing: [], withheld: [] },
  },
  {
    title: "AVAR-05: a plain set ANTHROPIC_API_KEY stays a reference",
    raw: "${ANTHROPIC_API_KEY}",
    fieldClass: "plain",
    env: { ANTHROPIC_API_KEY: "api-key-value" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "ref", name: "ANTHROPIC_API_KEY" }],
      missing: [],
      withheld: [],
    },
  },
  {
    title: "AVAR-05: a plain set Claude credential is withheld as empty text",
    raw: "${CLAUDE_CODE_OAUTH_TOKEN}",
    fieldClass: "plain",
    env: { CLAUDE_CODE_OAUTH_TOKEN: "oauth-token-value" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "" }],
      missing: [],
      withheld: [{ name: "CLAUDE_CODE_OAUTH_TOKEN", set: true }],
    },
  },
  {
    title: "AVAR-05: a plain set Claude credential ignores its default and is withheld",
    raw: "${CLAUDE_CODE_OAUTH_TOKEN:-d}",
    fieldClass: "plain",
    env: { CLAUDE_CODE_OAUTH_TOKEN: "oauth-token-value" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "" }],
      missing: [],
      withheld: [{ name: "CLAUDE_CODE_OAUTH_TOKEN", set: true }],
    },
  },
  {
    title: "AVAR-05: a plain unset Claude credential with a default becomes the default text",
    raw: "${CLAUDE_CODE_OAUTH_TOKEN:-d}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: { segments: [{ kind: "text", text: "d" }], missing: [], withheld: [] },
  },
  {
    title:
      "AVAR-05: a plain unset Claude credential is literal text, never a reference, and missing",
    raw: "${CLAUDE_CODE_OAUTH_TOKEN}",
    fieldClass: "plain",
    env: {},
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "${CLAUDE_CODE_OAUTH_TOKEN}" }],
      missing: ["CLAUDE_CODE_OAUTH_TOKEN"],
      withheld: [],
    },
  },
  {
    title: "AVAR-05: a plain set OTEL_ name is withheld as empty text",
    raw: "${OTEL_EXPORTER_OTLP_HEADERS}",
    fieldClass: "plain",
    env: { OTEL_EXPORTER_OTLP_HEADERS: "otel-value" },
    builtins: PROJECT,
    expanded: {
      segments: [{ kind: "text", text: "" }],
      missing: [],
      withheld: [{ name: "OTEL_EXPORTER_OTLP_HEADERS", set: true }],
    },
  },
];

describe("expandClaudeValue", () => {
  for (const { title, raw, fieldClass, env, builtins, expanded } of ROWS) {
    test(title, () => {
      // arrange
      const expectedValue = expanded;

      // act
      const expandedValue = expandClaudeValue(raw, fieldClass, env, builtins, undefined);

      // assert
      assert.deepStrictEqual(expandedValue, expectedValue);
    });
  }
});

interface OptionPassRow {
  readonly title: string;
  readonly raw: string;
  readonly fieldClass: FieldClass;
  readonly env: ClaudeEnv;
  readonly options: McpOptionPass;
  readonly segments: ExpandedValue["segments"];
}

const OWNED_MODE = "PI_CLAUDE_MARKETPLACE_OPTION_0123456789abcdef";

const REFERENCES: McpOptionPass = {
  form: "reference",
  names: new Map([
    ["mode", OWNED_MODE],
    ["a", "PI_CLAUDE_MARKETPLACE_OPTION_aaaaaaaaaaaaaaaa"],
    ["b", "PI_CLAUDE_MARKETPLACE_OPTION_bbbbbbbbbbbbbbbb"],
    ["ANTHROPIC_API_KEY", "PI_CLAUDE_MARKETPLACE_OPTION_cccccccccccccccc"],
    ["token", "PI_CLAUDE_MARKETPLACE_OPTION_dddddddddddddddd"],
  ]),
  secrets: new Set(["token"]),
};

const VALUES: McpOptionPass = {
  form: "text",
  mcpValues: new Map([
    ["mode", "fast"],
    ["empty", ""],
    ["home", "${HOME}"],
    ["marker", "{env:HOME}"],
    ["cloud", "${AWS_SECRET_ACCESS_KEY}"],
  ]),
};

const OPTION_PASS_ROWS: readonly OptionPassRow[] = [
  {
    title: "D-PG10-11: the reference form writes an option as a reference to its process variable",
    raw: "--mode=${user_config.mode}",
    fieldClass: "plain",
    env: {},
    options: REFERENCES,
    segments: [
      { kind: "text", text: "--mode=" },
      { kind: "ref", name: OWNED_MODE },
    ],
  },
  {
    title: "D-PG10-11: the reference form writes two adjacent options as two references",
    raw: "${user_config.a}${user_config.b}",
    fieldClass: "plain",
    env: {},
    options: REFERENCES,
    segments: [
      { kind: "ref", name: "PI_CLAUDE_MARKETPLACE_OPTION_aaaaaaaaaaaaaaaa" },
      { kind: "ref", name: "PI_CLAUDE_MARKETPLACE_OPTION_bbbbbbbbbbbbbbbb" },
    ],
  },
  {
    title: "D-PG10-11: an option named like a deny-listed variable is referenced, not withheld",
    raw: "${user_config.ANTHROPIC_API_KEY}",
    fieldClass: "remote",
    env: { ANTHROPIC_API_KEY: "api-key-value" },
    options: REFERENCES,
    segments: [{ kind: "ref", name: "PI_CLAUDE_MARKETPLACE_OPTION_cccccccccccccccc" }],
  },
  {
    title: "D-PG10-11: the text form writes an option's value as text",
    raw: "--mode=${user_config.mode}",
    fieldClass: "plain",
    env: {},
    options: VALUES,
    segments: [
      { kind: "text", text: "--mode=" },
      { kind: "text", text: "fast" },
    ],
  },
  {
    title:
      "D-PG10-21: the text form writes an option that is not required and has no default as the empty string",
    raw: "${user_config.empty}",
    fieldClass: "plain",
    env: {},
    options: VALUES,
    segments: [{ kind: "text", text: "" }],
  },
  {
    title: "D-PO1-05: the text form fills a variable name inside an option's value",
    raw: "${user_config.home}",
    fieldClass: "plain",
    env: { HOME: "/home/user" },
    options: VALUES,
    segments: [{ kind: "text", text: "/home/user" }],
  },
  {
    title: "D-PO1-09: an unset variable name inside an option's value is not reported missing",
    raw: "${user_config.home}",
    fieldClass: "plain",
    env: {},
    options: VALUES,
    segments: [{ kind: "text", text: "${HOME}" }],
  },
  {
    title:
      "D-PO1-05 / AVAR-05: a credential name inside a value in a remote field gives the empty string and is not reported withheld",
    raw: "${user_config.cloud}",
    fieldClass: "remote",
    env: { AWS_SECRET_ACCESS_KEY: "dummy-credential" },
    options: VALUES,
    segments: [{ kind: "text", text: "" }],
  },
  {
    title:
      "D-PO1-05 / AVAR-05: a remote credential name inside a value is filled in a plain field, as in the plugin's own text",
    raw: "${user_config.cloud}",
    fieldClass: "plain",
    env: { AWS_SECRET_ACCESS_KEY: "dummy-credential" },
    options: VALUES,
    segments: [{ kind: "text", text: "dummy-credential" }],
  },
  {
    title: "D-PG10-11: an option's value that holds an adapter marker stays text",
    raw: "${user_config.marker}",
    fieldClass: "remote",
    env: { HOME: "/home/user" },
    options: VALUES,
    segments: [{ kind: "text", text: "{env:HOME}" }],
  },
  {
    title: "D-PG10-11: the option pass runs after the path variables",
    raw: "${CLAUDE_PLUGIN_ROOT}/${user_config.mode}",
    fieldClass: "plain",
    env: {},
    options: REFERENCES,
    segments: [
      { kind: "text", text: "/plugins/acme/" },
      { kind: "ref", name: OWNED_MODE },
    ],
  },
  {
    title: "D-PG10-11: a key the text form lacks keeps its reference text",
    raw: "${user_config.other}",
    fieldClass: "plain",
    env: {},
    options: VALUES,
    segments: [{ kind: "text", text: "${user_config.other}" }],
  },
  {
    title:
      "D-PO5-02: the reference form names the place of a secret, also when the key has a variable",
    raw: "a-${user_config.token}-${user_config.mode}",
    fieldClass: "plain",
    env: {},
    options: REFERENCES,
    segments: [
      { kind: "text", text: "a-" },
      { kind: "secret", key: "token" },
      { kind: "text", text: "-" },
      { kind: "ref", name: OWNED_MODE },
    ],
  },
  {
    title: "D-PG10-11: a key the reference form lacks keeps its reference text",
    raw: "${user_config.other}-${user_config.mode}",
    fieldClass: "plain",
    env: {},
    options: REFERENCES,
    segments: [
      { kind: "text", text: "${user_config.other}-" },
      { kind: "ref", name: OWNED_MODE },
    ],
  },
];

describe("expandClaudeValue option pass", () => {
  for (const { title, raw, fieldClass, env, options, segments } of OPTION_PASS_ROWS) {
    test(title, () => {
      // arrange
      const expectedValue: ExpandedValue = { segments, missing: [], withheld: [] };

      // act
      const expandedValue = expandClaudeValue(raw, fieldClass, env, PROJECT, options);

      // assert
      assert.deepStrictEqual(expandedValue, expectedValue);
    });
  }

  test("D-PG10-11: the text around an option still goes through the variable scan", () => {
    // arrange
    const raw = "${PI_CM_V}-${user_config.mode}${ANTHROPIC_API_KEY}";
    const env: ClaudeEnv = { ANTHROPIC_API_KEY: "api-key-value" };

    // act
    const expandedValue = expandClaudeValue(raw, "remote", env, PROJECT, REFERENCES);

    // assert
    assert.deepStrictEqual(expandedValue, {
      segments: [
        { kind: "ref", name: "PI_CM_V" },
        { kind: "text", text: "-" },
        { kind: "ref", name: OWNED_MODE },
        { kind: "text", text: "" },
      ],
      missing: ["PI_CM_V"],
      withheld: [{ name: "ANTHROPIC_API_KEY", set: true }],
    });
  });

  test("D-PG10-11: with no option pass an option reference stays text", () => {
    // arrange
    const raw = "--mode=${user_config.mode}";

    // act
    const expandedValue = expandClaudeValue(raw, "plain", {}, PROJECT, undefined);

    // assert
    assert.deepStrictEqual(expandedValue, {
      segments: [{ kind: "text", text: raw }],
      missing: [],
      withheld: [],
    });
  });
});

interface ScanRow {
  readonly title: string;
  readonly server: unknown;
  readonly env: ClaudeEnv;
  readonly scan: ServerVariableScan;
}

const SCAN_ROWS: readonly ScanRow[] = [
  {
    title: "AVAR-04: a builtin placeholder never joins the text after it into a variable",
    server: { command: "$${CLAUDE_PLUGIN_ROOT}{PI_CM_JOINED}", args: ["${PI_CM_E}"] },
    env: {},
    scan: { unset: ["PI_CM_E"], withheld: [] },
  },
  {
    title: "AVAR-04: a remote builtin placeholder never joins the text after it into a variable",
    server: {
      type: "http",
      url: "https://a.example/$${CLAUDE_PROJECT_DIR}{PI_CM_JOINED}",
      headers: { "X-Data": "$${CLAUDE_PLUGIN_DATA}{PI_CM_JOINED}" },
    },
    env: {},
    scan: { unset: [], withheld: [] },
  },
  {
    title:
      "AVAR-04: lists a stdio server's unset args name and its set plain-listed env credential",
    server: {
      command: "${CLAUDE_PLUGIN_ROOT}/bin/x",
      args: ["${PI_CM_A}", "${PI_CM_B:-d}"],
      env: { TOKEN: "${CLAUDE_CODE_OAUTH_TOKEN}", CLAUDE_PLUGIN_ROOT: "${PI_CM_C}" },
    },
    env: { CLAUDE_CODE_OAUTH_TOKEN: "oauth-value" },
    scan: { unset: ["PI_CM_A"], withheld: ["CLAUDE_CODE_OAUTH_TOKEN"] },
  },
  {
    title: "AVAR-04: lists an unset plain-listed name with no default as unset, not withheld",
    server: { command: "${CLAUDE_CODE_OAUTH_TOKEN}" },
    env: {},
    scan: { unset: ["CLAUDE_CODE_OAUTH_TOKEN"], withheld: [] },
  },
  {
    title: "AVAR-04: never lists ${CLAUDE_PROJECT_DIR} or ${CLAUDE_PLUGIN_DATA}",
    server: {
      type: "stdio",
      command: "${CLAUDE_PROJECT_DIR}/run",
      args: ["${CLAUDE_PLUGIN_DATA}/db", 7],
      env: { DATA: "${CLAUDE_PLUGIN_DATA}", CLAUDE_PLUGIN_DATA: "${PI_CM_C}" },
    },
    env: {},
    scan: { unset: [], withheld: [] },
  },
  {
    title:
      "AVAR-05: lists a remote server's deny-listed references as withheld whether set or not, each once",
    server: {
      type: "streamable-http",
      url: "https://api.example.test/${ANTHROPIC_API_KEY}/${PI_CM_D}",
      headers: {
        Authorization: "Bearer ${ANTHROPIC_API_KEY}",
        "X-Oauth": "${CLAUDE_CODE_OAUTH_TOKEN}",
        "X-Github": "${GITHUB_TOKEN}",
        "X-Count": 3,
      },
    },
    env: { ANTHROPIC_API_KEY: "api-key-value", GITHUB_TOKEN: "github-value" },
    scan: { unset: ["PI_CM_D"], withheld: ["ANTHROPIC_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN"] },
  },
  {
    title: "AVAR-04: a ws server gives two empty lists",
    server: { type: "ws", url: "wss://db.example.test/${PI_CM_E}" },
    env: {},
    scan: { unset: [], withheld: [] },
  },
  {
    title: "AVAR-04: a host-only server type gives two empty lists",
    server: { type: "claudeai-proxy", url: "https://proxy.example.test/${PI_CM_E}" },
    env: {},
    scan: { unset: [], withheld: [] },
  },
  {
    title: "AVAR-04: a server with a non-string type gives two empty lists",
    server: { type: 7, command: "${PI_CM_E}" },
    env: {},
    scan: { unset: [], withheld: [] },
  },
  {
    title: "AVAR-04: a null server gives two empty lists",
    server: null,
    env: {},
    scan: { unset: [], withheld: [] },
  },
  {
    title: "AVAR-04: a string server gives two empty lists",
    server: "${PI_CM_E}",
    env: {},
    scan: { unset: [], withheld: [] },
  },
  {
    title: "AVAR-04: an array server gives two empty lists",
    server: ["${PI_CM_E}"],
    env: {},
    scan: { unset: [], withheld: [] },
  },
];

describe("scanClaudeServerVariables", () => {
  for (const { title, server, env, scan } of SCAN_ROWS) {
    test(title, () => {
      // arrange
      const expectedScan = scan;

      // act
      const serverScan = scanClaudeServerVariables(server, env);

      // assert
      assert.deepStrictEqual(serverScan, expectedScan);
    });
  }
});

interface OptionBlockRow {
  readonly title: string;
  readonly server: unknown;
  readonly options: ResolvedOptions | undefined;
  readonly block: McpOptionBlock | undefined;
}

// D-PG10-20: the full option shape. `token` is required with no default,
// `mode` has a default, and `note` is neither required nor given a default.
// `tool` and `home` hold defaults pi-mcp-adapter would expand to a home path,
// and `named` one it would not (D-PG10-11).
const OPTIONS = resolveOptions({
  token: { type: "string", title: "Token", description: "The token.", required: true },
  region: { type: "string", title: "Region", description: "The region.", required: true },
  mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  note: { type: "string", title: "Note", description: "The note." },
  tool: { type: "string", title: "Tool", description: "The tool.", default: "~/bin/tool" },
  home: { type: "string", title: "Home", description: "The home.", default: "~" },
  named: { type: "string", title: "Named", description: "The named.", default: "~user/bin" },
});

const REFUSABLE_SCHEMA = {
  token: { type: "string", title: "Token", description: "The token.", required: true },
  count: { type: "number", title: "Count", description: "The count.", default: 3 },
  mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
} as const;

const PARTLY_REFUSED = resolveOptions(REFUSABLE_SCHEMA, {
  kind: "values",
  values: new Map([["count", "many"]]),
});

/** A saved `extra` that is not declared and is too long. */
const LONG_UNDECLARED = resolveOptions(REFUSABLE_SCHEMA, {
  kind: "values",
  values: new Map([["extra", "漢".repeat(50_000)]]),
});

const UNSET_TOKEN: McpOptionBlock = { reason: "unset", keys: ["token"] };

// D-PO4-04: `token` and `key` are secrets once they are needed or saved, and
// `pin` has a declared default. The other options have a fault of their own.
const SECRET_SCHEMA = {
  token: {
    type: "string",
    title: "Token",
    description: "The token.",
    required: true,
    sensitive: true,
  },
  key: { type: "string", title: "Key", description: "The key.", sensitive: true },
  pin: {
    type: "string",
    title: "Pin",
    description: "The pin.",
    sensitive: true,
    default: "public",
  },
  count: { type: "number", title: "Count", description: "The count.", default: 3 },
  region: { type: "string", title: "Region", description: "The region.", required: true },
  tool: { type: "string", title: "Tool", description: "The tool.", default: "~/bin/tool" },
} as const;

const SECRETS = resolveOptions(SECRET_SCHEMA, {
  kind: "values",
  values: new Map([
    ["key", "dummy-value-7"],
    ["count", "many"],
  ]),
});

const UNREAD_SECRETS = resolveOptions(SECRET_SCHEMA, {
  kind: "none",
  secrets: { kind: "unreadable", reason: "it is no JSON" },
});

const OPTION_BLOCK_ROWS: readonly OptionBlockRow[] = [
  {
    title: "D-PO5-01: a saved secret in an env value blocks nothing",
    server: { command: "node", env: { KEY: "k ${user_config.key}" } },
    options: SECRETS,
    block: undefined,
  },
  {
    title: "D-PO5-01: a blank secret in an env value counts as no value",
    server: { command: "node", env: { KEY: "${user_config.key}" } },
    options: resolveOptions(SECRET_SCHEMA, { kind: "values", values: new Map([["key", " "]]) }),
    block: { reason: "unset", keys: ["key"] },
  },
  {
    title:
      "D-PO5-01: a sensitive option in an env value waits while the secrets file cannot be read",
    server: { command: "node", env: { KEY: "${user_config.key}", TOOL: "${user_config.tool}" } },
    options: UNREAD_SECRETS,
    block: { reason: "unreadable", keys: ["key"] },
  },
  {
    title: "D-PO5-01: a saved secret in command blocks nothing",
    server: { command: "${user_config.key}/bin" },
    options: SECRETS,
    block: undefined,
  },
  {
    title: "D-PO5-01: a saved secret in an args element blocks nothing",
    server: { command: "node", args: ["${user_config.key}"] },
    options: SECRETS,
    block: undefined,
  },
  {
    title: "D-PO5-01: a saved secret in url blocks nothing",
    server: { type: "http", url: "https://x.example/${user_config.key}" },
    options: SECRETS,
    block: undefined,
  },
  {
    title: "D-PO5-01: a blank secret in an args element counts as no value",
    server: { command: "node", args: ["${user_config.key}"] },
    options: resolveOptions(SECRET_SCHEMA, { kind: "values", values: new Map([["key", " "]]) }),
    block: { reason: "unset", keys: ["key"] },
  },
  {
    title: "D-PO5-01: a sensitive option in url waits while the secrets file cannot be read",
    server: { type: "http", url: "https://x.example/${user_config.key}" },
    options: UNREAD_SECRETS,
    block: { reason: "unreadable", keys: ["key"] },
  },
  {
    title: "D-PO5-01: a saved secret in a header blocks nothing",
    server: {
      type: "http",
      url: "https://x.example/mcp",
      headers: { A: "Bearer ${user_config.key}" },
    },
    options: SECRETS,
    block: undefined,
  },
  {
    title: "D-PO5-01: a required secret with no value in a header blocks the server as unset",
    server: {
      type: "http",
      url: "https://x.example/mcp",
      headers: { A: "Bearer ${user_config.token}", B: "${user_config.key}" },
    },
    options: SECRETS,
    block: UNSET_TOKEN,
  },
  {
    title: "D-PO5-01: a required secret with no value in url blocks the server as unset",
    server: { type: "http", url: "https://x.example/${user_config.token}" },
    options: SECRETS,
    block: UNSET_TOKEN,
  },
  {
    title:
      "D-PO5-01: an optional secret with no value and one with a declared default block nothing",
    server: { command: "node", env: { KEY: "${user_config.key}", PIN: "${user_config.pin}" } },
    options: resolveOptions(SECRET_SCHEMA),
    block: undefined,
  },
  {
    title:
      "D-PO5-01: a required secret with no value in command and args blocks the server as unset once",
    server: { command: "${user_config.token}", args: ["${user_config.token}"] },
    options: SECRETS,
    block: UNSET_TOKEN,
  },
  {
    title:
      "D-PO5-01: a required sensitive option with no value in an env value blocks the server as unset",
    server: { command: "node", env: { TOKEN: "${user_config.token}" } },
    options: SECRETS,
    block: UNSET_TOKEN,
  },
  {
    title:
      "D-PO5-01: beside a saved secret, a refused option stands before one with no value and one with a home path",
    server: {
      command: "${user_config.tool}",
      args: ["${user_config.count}", "${user_config.region}", "${user_config.key}"],
    },
    options: SECRETS,
    block: { reason: "refused", keys: ["count"] },
  },
  {
    title: "D-PO5-01: a refused secret in an args element blocks the server as refused",
    server: { command: "node", args: ["${user_config.pins}"] },
    options: resolveOptions(
      { pins: { type: "number", title: "Pins", description: "The pins.", sensitive: true } },
      { kind: "values", values: new Map([["pins", "many"]]) },
    ),
    block: { reason: "refused", keys: ["pins"] },
  },
  {
    title:
      "D-PO5-01: saved values that cannot be read block a server that names a sensitive option as unreadable",
    server: { command: "node", args: ["${user_config.count}", "${user_config.pin}"] },
    options: resolveOptions(SECRET_SCHEMA, { kind: "unreadable", reason: "it is not an object" }),
    block: { reason: "unreadable", keys: ["count", "pin"] },
  },
  {
    title: "D-PO4-04: a sensitive option with a declared default blocks nothing",
    server: { command: "node", args: ["${user_config.pin}"] },
    options: SECRETS,
    block: undefined,
  },
  {
    title: "D-PO4-04: a sensitive option that is not required and has no value blocks nothing",
    server: { command: "node", args: ["${user_config.key}"] },
    options: resolveOptions(SECRET_SCHEMA),
    block: undefined,
  },
  {
    title: "D-PG10-21: a required option with no default in command blocks the server",
    server: { command: "${user_config.token}" },
    options: OPTIONS,
    block: UNSET_TOKEN,
  },
  {
    title: "D-PG10-21: a required option with no default in an args element blocks the server",
    server: { command: "node", args: ["--token=${user_config.token}"] },
    options: OPTIONS,
    block: UNSET_TOKEN,
  },
  {
    title: "D-PG10-21: a required option with no default in an env value blocks the server",
    server: { command: "node", env: { TOKEN: "${user_config.token}" } },
    options: OPTIONS,
    block: UNSET_TOKEN,
  },
  {
    title: "D-PG10-21: a required option with no default in url blocks the server",
    server: { type: "http", url: "https://${user_config.token}.example/mcp" },
    options: OPTIONS,
    block: UNSET_TOKEN,
  },
  {
    title: "D-PG10-21: a required option with no default in a headers value blocks the server",
    server: {
      type: "sse",
      url: "https://x.example/sse",
      headers: { Authorization: "Bearer ${user_config.token}" },
    },
    options: OPTIONS,
    block: UNSET_TOKEN,
  },
  {
    title: "D-PG10-08: a key the manifest does not declare blocks the server",
    server: { command: "node", args: ["${user_config.missing}"] },
    options: OPTIONS,
    block: { reason: "unset", keys: ["missing"] },
  },
  {
    title: "D-PG10-21: lists each key once, in first-seen field order",
    server: {
      command: "${user_config.region}",
      args: ["${user_config.token}", "${user_config.region}"],
      env: { TOKEN: "${user_config.token}" },
    },
    options: OPTIONS,
    block: { reason: "unset", keys: ["region", "token"] },
  },
  {
    title: "D-PG10-21: an option with a default blocks nothing",
    server: { command: "node", args: ["${user_config.mode}"] },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-21: an option that is not required and has no default blocks nothing",
    server: { type: "http", url: "https://x.example/mcp", headers: { N: "${user_config.note}" } },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-21: a server with no option reference blocks nothing",
    server: { command: "node", args: ["${CLAUDE_PLUGIN_ROOT}/server.js", "${HOME}"] },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-21: a reference under an env key Claude writes as is blocks nothing",
    server: { command: "node", env: { CLAUDE_PLUGIN_DATA: "${user_config.token}" } },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-21: a server that is not an object blocks nothing",
    server: "${user_config.token}",
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-21: a plugin that declares no userConfig blocks nothing",
    server: { command: "${user_config.token}" },
    options: undefined,
    block: undefined,
  },
  {
    title:
      "D-PG10-11: a command that starts with an option holding a path under home blocks the server",
    server: { command: "${user_config.tool}" },
    options: OPTIONS,
    block: { reason: "home-path", keys: ["tool"] },
  },
  {
    title:
      "D-PG10-11: a command that starts with an option holding the home marker alone blocks the server",
    server: { command: "${user_config.home}/bin/tool" },
    options: OPTIONS,
    block: { reason: "home-path", keys: ["home"] },
  },
  {
    title: "D-PG10-11: a command that names a home-path option after other text blocks nothing",
    server: { command: "/opt${user_config.tool}" },
    options: OPTIONS,
    block: undefined,
  },
  {
    title:
      "D-PG10-11: a command that starts with an option the adapter would not expand blocks nothing",
    server: { command: "${user_config.named}" },
    options: OPTIONS,
    block: undefined,
  },
  {
    title:
      "D-PG10-11: a home-path option in command blocks nothing for a plugin with no userConfig",
    server: { command: "${user_config.tool}" },
    options: undefined,
    block: undefined,
  },
  {
    title: "D-PG10-11: a server that also names an option with no value is reported as unset",
    server: { command: "${user_config.tool}", env: { TOKEN: "${user_config.token}" } },
    options: OPTIONS,
    block: UNSET_TOKEN,
  },
  {
    title: "D-PG10-11: an args element that starts with a home-path option blocks the server",
    server: { command: "node", args: ["--tool", "${user_config.tool}"] },
    options: OPTIONS,
    block: { reason: "home-path", keys: ["tool"] },
  },
  {
    title: "D-PG10-11: lists each home-path key once, command first and then the args in order",
    server: {
      command: "${user_config.home}",
      args: ["${user_config.tool}", "${user_config.home}", "${user_config.tool}/x"],
    },
    options: OPTIONS,
    block: { reason: "home-path", keys: ["home", "tool"] },
  },
  {
    title: "D-PG10-11: a home-path option after options without text in command blocks the server",
    server: { command: "${user_config.note}${user_config.note}${user_config.tool}" },
    options: OPTIONS,
    block: { reason: "home-path", keys: ["tool"] },
  },
  {
    title: "D-PG10-11: a home-path option after an option with text in command blocks nothing",
    server: { command: "${user_config.mode}${user_config.tool}" },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-11: a command of options without text blocks nothing",
    server: { command: "${user_config.note}${user_config.note}" },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-11: a home-path option after other text in an args element blocks nothing",
    server: { command: "node", args: ["--tool=${user_config.tool}"] },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-11: a home-path option at the start of an env value blocks nothing",
    server: { command: "node", env: { TOOL: "${user_config.tool}" } },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-11: a home-path option at the start of url blocks nothing",
    server: { type: "http", url: "${user_config.tool}" },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-11: a home-path option at the start of a headers value blocks nothing",
    server: { type: "sse", url: "https://x.example/sse", headers: { T: "${user_config.tool}" } },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-11: an args element that is not a string blocks nothing",
    server: { command: "node", args: [7, { a: "${user_config.tool}" }] },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PG10-11: args that is not an array blocks nothing",
    server: { command: "node", args: "${user_config.tool}" },
    options: OPTIONS,
    block: undefined,
  },
  {
    title: "D-PO1-05: an option whose saved value does not fit blocks the server as refused",
    server: { command: "node", args: ["${user_config.count}"] },
    options: PARTLY_REFUSED,
    block: { reason: "refused", keys: ["count"] },
  },
  {
    title: "D-PO1-05: a server that names a refused option and one with no value is refused",
    server: { command: "${user_config.token}", args: ["${user_config.count}"] },
    options: PARTLY_REFUSED,
    block: { reason: "refused", keys: ["count"] },
  },
  {
    title:
      "D-PO1-05: an option whose text is too long for a variable blocks the server that names it",
    server: { command: "${user_config.token}", args: ["${user_config.mode}"] },
    options: resolveOptions(REFUSABLE_SCHEMA, {
      kind: "values",
      values: new Map([["mode", "漢".repeat(50_000)]]),
    }),
    block: { reason: "too-long", keys: ["mode"] },
  },
  {
    title: "D-PO1-05: an undeclared option whose text is too long blocks the server that names it",
    server: { command: "node", args: ["${user_config.extra}"] },
    options: LONG_UNDECLARED,
    block: { reason: "too-long", keys: ["extra"] },
  },
  {
    title: "D-PO1-05: a server that names a declared option runs beside a refused undeclared one",
    server: { command: "node", args: ["${user_config.mode}"] },
    options: LONG_UNDECLARED,
    block: undefined,
  },
  {
    title: "D-PO1-05: a server that names only a usable option runs beside a refused one",
    server: { command: "node", args: ["${user_config.mode}"] },
    options: PARTLY_REFUSED,
    block: undefined,
  },
  {
    title: "D-PO1-05: saved values that cannot be read block each server that names an option",
    server: { command: "${user_config.missing}", args: ["${user_config.mode}"] },
    options: resolveOptions(REFUSABLE_SCHEMA, {
      kind: "unreadable",
      reason: "it is not an object",
    }),
    block: { reason: "unreadable", keys: ["mode"] },
  },
  {
    title: "D-PO1-05: stored options that cannot be read block a server with every key it names",
    server: { command: "${user_config.token}", args: ["${user_config.mode}"] },
    options: { ...resolveOptions({}), unreadable: true },
    block: { reason: "unreadable", keys: ["token", "mode"] },
  },
  {
    title: "D-PO1-05: a server that names no option runs while the options cannot be read",
    server: { command: "node" },
    options: { ...resolveOptions({}), unreadable: true },
    block: undefined,
  },
];

describe("mcpOptionBlock", () => {
  for (const { title, server, options, block } of OPTION_BLOCK_ROWS) {
    test(title, () => {
      // arrange
      const expectedBlock = block;

      // act
      const optionBlock = mcpOptionBlock(server, options, {});

      // assert
      assert.deepStrictEqual(optionBlock, expectedBlock);
    });
  }
});

const BEFORE_OPTION_ENV = {
  PI_CM_SET: "/opt",
  PI_CM_EMPTY: "",
  CLAUDE_CODE_OAUTH_TOKEN: "dummy-token",
};

describe("isServerSecret", () => {
  for (const { key, secret } of [
    { key: "key", secret: true },
    { key: "token", secret: true },
    { key: "pin", secret: false },
    { key: "tool", secret: false },
    { key: "missing", secret: false },
  ]) {
    test(`D-PO4-04: answers ${String(secret)} for ${key}`, () => {
      // act
      const answer = isServerSecret(SECRETS, key);

      // assert
      assert.strictEqual(answer, secret);
    });
  }
});

describe("serverSecretsOf", () => {
  test("D-PO5-01: gives each saved secret, and no default, no other option, and no blank text", () => {
    // arrange
    const options = resolveOptions(SECRET_SCHEMA, {
      kind: "values",
      values: new Map([
        ["count", "3"],
        ["token", " \t"],
      ]),
      secrets: {
        kind: "values",
        values: new Map([
          ["key", "dummy-value-7"],
          ["undeclared", "dummy-value-8"],
        ]),
      },
    });

    // act
    const secrets = serverSecretsOf(options);

    // assert
    assert.deepStrictEqual(
      secrets,
      new Map([
        ["key", "dummy-value-7"],
        ["undeclared", "dummy-value-8"],
      ]),
    );
  });
});

describe("mcpOptionBlock and the home path of a secret", () => {
  const optionsWithKey = (key: string): ResolvedOptions =>
    resolveOptions(SECRET_SCHEMA, {
      kind: "values",
      values: new Map([["region", "eu"]]),
      secrets: { kind: "values", values: new Map([["key", key]]) },
    });
  const homePathOfKey: McpOptionBlock = { reason: "home-path", keys: ["key"] };

  for (const { title, secret, server, env, block } of [
    {
      title: "a path under home at the start of command blocks the server",
      secret: "~/x",
      server: { command: "${user_config.key}/bin" },
      env: {},
      block: homePathOfKey,
    },
    {
      title: "a path under home at the start of an args element blocks the server",
      secret: "~/x",
      server: { command: "node", args: ["--key", "${user_config.key}"] },
      env: {},
      block: homePathOfKey,
    },
    {
      title: "the home marker alone in command blocks the server",
      secret: "~",
      server: { command: "${user_config.key}" },
      env: {},
      block: homePathOfKey,
    },
    {
      title: "the home marker alone in an args element blocks the server",
      secret: "~",
      server: { command: "node", args: ["${user_config.key}"] },
      env: {},
      block: homePathOfKey,
    },
    {
      title: "a reference to a variable that holds a path under home blocks the server",
      secret: "${PI_CM_KEY_PATH}",
      server: { command: "node", args: ["${user_config.key}"] },
      env: { PI_CM_KEY_PATH: "~/x" },
      block: homePathOfKey,
    },
    {
      title: "without an environment, a path under home blocks the server",
      secret: "~/x",
      server: { command: "node", args: ["${user_config.key}"] },
      env: undefined,
      block: homePathOfKey,
    },
    {
      title: "without an environment, a reference stays as saved and blocks nothing",
      secret: "${PI_CM_KEY_PATH}",
      server: { command: "node", args: ["${user_config.key}"] },
      env: undefined,
      block: undefined,
    },
    {
      title: "a secret with other text before an option with a home path blocks nothing",
      secret: "dummy-value-7",
      server: { command: "${user_config.key}${user_config.tool}" },
      env: {},
      block: undefined,
    },
    {
      title: "a path under home in env blocks nothing",
      secret: "~/x",
      server: { command: "node", env: { KEY: "${user_config.key}" } },
      env: {},
      block: undefined,
    },
    {
      title: "a path under home in url and a header blocks nothing",
      secret: "~/x",
      server: { type: "http", url: "${user_config.key}", headers: { A: "${user_config.key}" } },
      env: {},
      block: undefined,
    },
  ] as const) {
    test(`D-PO5-01 / D-PG10-11: ${title}`, () => {
      // act
      const optionBlock = mcpOptionBlock(server, optionsWithKey(secret), env);

      // assert
      assert.deepStrictEqual(optionBlock, block);
    });
  }
});

describe("directOptionKeys", () => {
  for (const { title, server, keys } of [
    {
      title: "command and args, each key once",
      server: {
        command: "${user_config.a}",
        args: ["${user_config.b}/${user_config.a}", 7],
        env: { C: "${user_config.c}" },
      },
      keys: ["a", "b"],
    },
    {
      title: "url",
      server: {
        type: "http",
        url: "https://x.example/${user_config.a}",
        headers: { B: "${user_config.b}" },
      },
      keys: ["a"],
    },
    {
      title: "no field when only env names an option",
      server: { command: "node", env: { A: "${user_config.a}" } },
      keys: [],
    },
    {
      title: "no field when only a header names an option",
      server: { type: "sse", url: "https://x.example", headers: { A: "${user_config.a}" } },
      keys: [],
    },
    {
      title: "no field of a type that Claude Code does not know",
      server: { type: "pipe", command: "${user_config.a}" },
      keys: [],
    },
    { title: "no field of a server that is no object", server: "${user_config.a}", keys: [] },
  ]) {
    test(`D-PO5-01: gives the option keys of ${title}`, () => {
      // act
      const direct = directOptionKeys(server);

      // assert
      assert.deepStrictEqual(direct, keys);
    });
  }
});

describe("runsFromMemory", () => {
  const secretsSaved = resolveOptions(SECRET_SCHEMA, {
    kind: "values",
    values: new Map([["region", "eu"]]),
    secrets: {
      kind: "values",
      values: new Map([
        ["key", "dummy-value-7"],
        ["count", "4"],
      ]),
    },
  });

  for (const { title, server, options, inMemory } of [
    {
      title: "a secret in command",
      server: { command: "${user_config.key}/bin" },
      options: secretsSaved,
      inMemory: true,
    },
    {
      title: "a secret in an argument",
      server: { type: "stdio", command: "node", args: ["--region", "k=${user_config.key}"] },
      options: secretsSaved,
      inMemory: true,
    },
    {
      title: "a secret in url",
      server: { type: "http", url: "https://example.com/${user_config.key}" },
      options: secretsSaved,
      inMemory: true,
    },
    {
      title: "a secret in an argument and in env",
      server: {
        command: "node",
        args: ["${user_config.key}"],
        env: { KEY: "${user_config.key}" },
      },
      options: secretsSaved,
      inMemory: true,
    },
    {
      title: "an option that is not sensitive with its value in the secrets file",
      server: { command: "node", args: ["${user_config.count}"] },
      options: secretsSaved,
      inMemory: true,
    },
    {
      title: "a secret only in env",
      server: { command: "node", args: ["server.js"], env: { KEY: "${user_config.key}" } },
      options: secretsSaved,
      inMemory: false,
    },
    {
      title: "a secret only in headers",
      server: {
        type: "http",
        url: "https://example.com",
        headers: { Authorization: "Bearer ${user_config.key}" },
      },
      options: secretsSaved,
      inMemory: false,
    },
    {
      title: "a required sensitive option with no value",
      server: { command: "node", args: ["${user_config.token}"] },
      options: secretsSaved,
      inMemory: false,
    },
    {
      title: "an optional sensitive option with no value",
      server: { command: "node", args: ["${user_config.key}"] },
      options: resolveOptions(SECRET_SCHEMA, { kind: "none" }),
      inMemory: false,
    },
    {
      title: "a sensitive option with a declared default",
      server: { command: "node", args: ["${user_config.pin}"] },
      options: secretsSaved,
      inMemory: false,
    },
    {
      title: "an option that is no secret",
      server: { command: "node", args: ["${user_config.region}"] },
      options: secretsSaved,
      inMemory: false,
    },
    {
      title: "a type that Claude Code does not know",
      server: { type: "pipe", command: "${user_config.key}" },
      options: secretsSaved,
      inMemory: false,
    },
    {
      title: "a server that is no object",
      server: "${user_config.key}",
      options: secretsSaved,
      inMemory: false,
    },
    {
      title: "a plugin that declares no option",
      server: { command: "${user_config.key}" },
      options: undefined,
      inMemory: false,
    },
  ]) {
    test(`D-PO5-03: answers ${String(inMemory)} for ${title}`, () => {
      // act
      const answer = runsFromMemory(server, options);

      // assert
      assert.strictEqual(answer, inMemory);
    });
  }
});

describe("isPlainSegment", () => {
  for (const { segment, plain } of [
    { segment: { kind: "text", text: "a" }, plain: true },
    { segment: { kind: "ref", name: "A" }, plain: true },
    { segment: { kind: "secret", key: "token" }, plain: false },
  ] as const) {
    test(`D-PO5-02: answers ${String(plain)} for a segment of the kind ${segment.kind}`, () => {
      // act
      const answer = isPlainSegment(segment);

      // assert
      assert.strictEqual(answer, plain);
    });
  }
});

describe("mcpOptionBlock: what stands before an option with a home path", () => {
  for (const { title, before } of [
    { title: "an unset variable with an empty default", before: "${PI_CM_UNSET:-}" },
    { title: "an unset variable", before: "${PI_CM_UNSET}" },
    { title: "an empty variable whose default has text", before: "${PI_CM_EMPTY:-/opt}" },
    { title: "a withheld variable", before: "${CLAUDE_CODE_OAUTH_TOKEN}" },
    {
      title: "an empty default of a withheld name",
      before: "${CLAUDE_CODE_OAUTH_REFRESH_TOKEN:-}",
    },
    {
      title: "an option without text and an empty default",
      before: "${user_config.note}${PI_CM_UNSET:-}",
    },
  ]) {
    test(`D-PG10-11: ${title} leaves the option at the start of the command and of an args element`, () => {
      // arrange
      const value = `${before}\${user_config.tool}`;
      const expectedBlock = { reason: "home-path", keys: ["tool"] };

      // act
      const commandBlock = mcpOptionBlock({ command: value }, OPTIONS, BEFORE_OPTION_ENV);
      const argsBlock = mcpOptionBlock(
        { command: "node", args: [value] },
        OPTIONS,
        BEFORE_OPTION_ENV,
      );

      // assert
      assert.deepStrictEqual([commandBlock, argsBlock], [expectedBlock, expectedBlock]);
    });
  }

  for (const { title, before } of [
    { title: "a set variable", before: "${PI_CM_SET}" },
    { title: "a set variable with an empty default", before: "${PI_CM_SET:-}" },
    { title: "a default with text", before: "${PI_CM_UNSET:-/opt}" },
    { title: "a withheld name with no value", before: "${CLAUDE_CODE_OAUTH_REFRESH_TOKEN}" },
    { title: "the plugin root", before: "${CLAUDE_PLUGIN_ROOT}" },
    { title: "the project folder", before: "${CLAUDE_PROJECT_DIR}" },
    { title: "the variable of another option", before: "${PI_CLAUDE_MARKETPLACE_OPTION_note}" },
    { title: "a space", before: "${PI_CM_UNSET:- }" },
  ]) {
    test(`D-PG10-11: ${title} before the option blocks nothing for its home path`, () => {
      // arrange
      const args = [`${before}\${user_config.tool}`];

      // act
      const block = mcpOptionBlock({ command: "node", args }, OPTIONS, BEFORE_OPTION_ENV);

      // assert
      assert.strictEqual(block, undefined);
    });
  }

  test("D-PG10-11: a variable before the option counts as text for Pi's built-in MCP", () => {
    // arrange
    const server = { command: "${PI_CM_UNSET:-}${user_config.tool}" };

    // act
    const block = mcpOptionBlock(server, OPTIONS, undefined);

    // assert
    assert.strictEqual(block, undefined);
  });
});

describe("serverOptionKeys", () => {
  for (const { title, server, keys } of [
    {
      title: "names each option of a stdio server once, in first-seen field order",
      server: {
        command: "${user_config.tool}",
        args: ["--token=${user_config.token}", "${user_config.tool}"],
        env: { MODE: "${user_config.mode}", CLAUDE_PLUGIN_DATA: "${user_config.data}" },
      },
      keys: ["tool", "token", "mode"],
    },
    {
      title: "names the options in the url and the headers of a remote server",
      server: {
        type: "http",
        url: "https://${user_config.host}/mcp",
        headers: { Authorization: "Bearer ${user_config.token}" },
      },
      keys: ["host", "token"],
    },
    {
      title: "names nothing for a server without an option",
      server: { command: "node" },
      keys: [],
    },
    { title: "names nothing for a server that is not an object", server: "node", keys: [] },
  ]) {
    test(`D-PO1-05: ${title}`, () => {
      // arrange
      const expectedKeys = keys;

      // act
      const optionKeys = serverOptionKeys(server);

      // assert
      assert.deepStrictEqual(optionKeys, expectedKeys);
    });
  }
});

test("a missing required bundle setting blocks startup without exposing it in the command", () => {
  // arrange
  const server = { command: "node", _bundleRequired: ["${user_config.db.color}"] };
  const options = resolveOptions({
    "db.color": { type: "string", title: "Color", description: "Color", required: true },
  });

  // act
  const block = mcpOptionBlock(server, options, undefined);

  // assert
  assert.deepStrictEqual(block, { reason: "unset", keys: ["db.color"] });
  assert.deepStrictEqual(directOptionKeys(server), []);
});
