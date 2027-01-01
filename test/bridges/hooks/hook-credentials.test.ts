import assert from "node:assert/strict";
import { test } from "node:test";

import { inheritedHookEnv } from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-credentials.ts";

test("keeps Pi's login token and telemetry out of hooks even with the scrub off", () => {
  // arrange
  const env = {
    ANTHROPIC_OAUTH_TOKEN: "login",
    CLAUDE_CODE_OAUTH_TOKEN: "other",
    OTEL_TRACE: "detail",
    ANTHROPIC_API_KEY: "key",
  };

  // act
  const inherited = inheritedHookEnv(env);

  // assert
  assert.deepStrictEqual(inherited, { ANTHROPIC_API_KEY: "key" });
  assert.strictEqual(env.ANTHROPIC_OAUTH_TOKEN, "login");
});

test("ignores case on Windows when withholding the login token", () => {
  // arrange
  const env = { Anthropic_OAuth_Token: "pi", Other: "ok" };

  // act
  const inherited = inheritedHookEnv(env, "win32");

  // assert
  assert.deepStrictEqual(inherited, { Other: "ok" });
});

test("removes credentials by name or value and keeps GitHub tokens, git settings and proxy addresses", () => {
  // arrange
  const env = {
    CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
    CLAUDE_CONFIG_DIR: "/private",
    AWS_SECRET_ACCESS_KEY: "secret",
    SYSTEM_ACCESSTOKEN: "CI",
    db_password: "pass",
    AUTH_KEY: "key",
    SSH_AUTH_SOCK: "/agent",
    POETRY_HTTP_BASIC_TEST_USERNAME: "user",
    SECRETARY: "ok",
    GH_TOKEN: "gh",
    GITHUB_ENTERPRISE_TOKEN: "github",
    NPM_TOKEN: "npm",
    HTTP_PROXY: "http://a:b@proxy.invalid",
    GIT_CONFIG_VALUE_1: "https://a:b@host.invalid",
    DATABASE_URL: "postgres://u:p@host.invalid",
    PIP_INDEX_URL: "https://user:pass@p.invalid/",
    NPM_CONFIG_REGISTRY: "https://name@example.invalid/repo",
    PYPI: "https://example.invalid?token=x",
    HEADER: "x-api-key: x",
    PEM: ["-----BEGIN", "PRIVATE KEY-----"].join(" "),
    MAYBE: undefined,
  };

  // act
  const inherited = inheritedHookEnv(env, "linux");

  // assert
  assert.deepStrictEqual(inherited, {
    CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
    SECRETARY: "ok",
    GH_TOKEN: "gh",
    GITHUB_ENTERPRISE_TOKEN: "github",
    HTTP_PROXY: "http://a:b@proxy.invalid",
    GIT_CONFIG_VALUE_1: "https://a:b@host.invalid",
    NPM_CONFIG_REGISTRY: "https://example.invalid/repo",
    PIP_INDEX_URL: "https://p.invalid/",
    MAYBE: undefined,
  });
});
