import assert from "node:assert/strict";
import { test } from "node:test";

import { withoutRemovedVariables } from "../../extensions/pi-claude-marketplace/shared/subprocess-env.ts";

for (const name of [
  "OTEL_EXPORTER_OTLP_HEADERS",
  "otel_service_name",
  "CLAUDE_CODE_OAUTH_TOKEN",
  "CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR",
  "CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR",
  "CLAUDE_CODE_WEBSOCKET_AUTH_FILE_DESCRIPTOR",
  "CCR_AGENT_PROXY_TOKEN_FILE_DESCRIPTOR",
  "CLAUDE_TRUSTED_DEVICE_TOKEN",
]) {
  test(`D-CPL4-08: removes ${name} and keeps the variable beside it`, () => {
    // arrange
    const inherited = { [name]: "word", HOME: "/home/user" };

    // act
    const environment = withoutRemovedVariables(inherited, "linux");

    // assert
    assert.deepStrictEqual(environment, { HOME: "/home/user" });
  });
}

test("D-CPL4-08: keeps the other credentials and the names that only look like telemetry settings", () => {
  // arrange
  const inherited = {
    ANTHROPIC_API_KEY: "word",
    ANTHROPIC_AUTH_TOKEN: "word",
    AWS_ACCESS_KEY_ID: "word",
    AWS_SECRET_ACCESS_KEY: "word",
    AWS_SESSION_TOKEN: "word",
    CLAUDE_CODE_ENABLE_TELEMETRY: "1",
    CLAUDE_CODE_OAUTH_REFRESH_TOKEN: "word",
    CLAUDE_CODE_OAUTH_SCOPES: "word",
    MY_OTEL_NAME: "word",
    NPM_TOKEN: "word",
    TRACEPARENT: "word",
  };
  const expectedEnvironment = { ...inherited };

  // act
  const environment = withoutRemovedVariables(inherited, "linux");

  // assert
  assert.deepStrictEqual(environment, expectedEnvironment);
});

test("D-CPL4-08: keeps a token name in small letters on Linux, where it is another variable", () => {
  // act
  const environment = withoutRemovedVariables({ claude_code_oauth_token: "word" }, "linux");

  // assert
  assert.deepStrictEqual(environment, { claude_code_oauth_token: "word" });
});

test("D-CPL4-08: removes a token name in small letters on Windows", () => {
  // act
  const environment = withoutRemovedVariables(
    { claude_code_oauth_token: "word", Path: "word" },
    "win32",
  );

  // assert
  assert.deepStrictEqual(environment, { Path: "word" });
});

test("D-CPL4-08: does not change the environment that it reads", () => {
  // arrange
  const inherited = { CLAUDE_CODE_OAUTH_TOKEN: "word", HOME: "/home/user" };

  // act
  withoutRemovedVariables(inherited);

  // assert
  assert.deepStrictEqual(inherited, { CLAUDE_CODE_OAUTH_TOKEN: "word", HOME: "/home/user" });
});
