import assert from "node:assert/strict";
import { test } from "node:test";

import { httpHookHeaders } from "../../../extensions/pi-claude-marketplace/bridges/hooks/http-headers.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

test("expands adjacent references once and strips line breaks after substitution", () => {
  // arrange
  const decl = {
    type: "http",
    headers: {
      "X-Test": "\\$A${B}$A/$MISSING/\r$unset\n",
      Authorization: "Bearer $GITHUB_TOKEN",
      "X-Key": "$MY_SECRET",
    },
    allowedEnvVars: ["A", "B", "MISSING", "unset", "GITHUB_TOKEN", "MY_SECRET"],
  };
  const env = { A: "a", B: "$A\n\rb", unset: undefined, GITHUB_TOKEN: "git", MY_SECRET: "custom" };

  // act
  const headers = httpHookHeaders(decl, undefined, env);

  // assert
  assert.deepStrictEqual(
    { ...headers },
    { "x-test": "\\a$Aba//", authorization: "Bearer git", "x-key": "custom" },
  );
});

for (const name of [
  "PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152",
  "pi_claude_marketplace_option_dfe5a3203c6b2152",
]) {
  test(`D-PO1-05: never reads the plugin option variable ${name}`, (t) => {
    // arrange
    const decl = { type: "http", headers: { X: `[$${name}]` }, allowedEnvVars: [name] };
    const diagnostics = captureDebugLog(t);

    // act
    const headers = httpHookHeaders(decl, undefined, { [name]: "dummy-other" });

    // assert
    assert.deepStrictEqual({ ...headers }, { x: "[]" });
    assert.deepStrictEqual(diagnostics, [`[hooks] http: env var $${name} holds a plugin option`]);
  });
}

for (const name of [
  "ANTHROPIC_API_KEY",
  "anthropic_api_key",
  "ANTHROPIC_OAUTH_TOKEN",
  "AWS_SECRET_ACCESS_KEY",
  "INPUT_ANTHROPIC_API_KEY",
  "OTEL_EXPORTER_OTLP_HEADERS",
  "BUNDLE_GEMS__EXAMPLE__COM",
  "CARGO_REGISTRIES_FOO_TOKEN",
  "GIT_CONFIG_PARAMETERS",
]) {
  test(`never reads the credential variable ${name}`, (t) => {
    // arrange
    const decl = { type: "http", headers: { X: `$${name}` }, allowedEnvVars: [name] };
    const env = {
      get [name](): string {
        return assert.fail("read a credential");
      },
    };
    const diagnostics = captureDebugLog(t);

    // act
    const headers = httpHookHeaders(decl, [name], env);

    // assert
    assert.deepStrictEqual({ ...headers }, { x: "" });
    assert.deepStrictEqual(diagnostics, [`[hooks] http: env var $${name} is a credential`]);
  });
}

test("requires an exact match in each list before reading the environment", (t) => {
  // arrange
  const headers = { X: "$A$B" };
  const env = { A: "secret", B: "secret" };
  const diagnostics = captureDebugLog(t);

  // act
  const omitted = httpHookHeaders({ type: "http", headers }, undefined, env);
  const limited = httpHookHeaders({ type: "http", headers, allowedEnvVars: ["a", "B"] }, [], env);

  // assert
  assert.deepStrictEqual({ ...omitted }, { x: "" });
  assert.deepStrictEqual({ ...limited }, { x: "" });
  assert.deepStrictEqual(diagnostics, [
    "[hooks] http: env var $A not in allowedEnvVars",
    "[hooks] http: env var $B not in allowedEnvVars",
    "[hooks] http: env var $A not in allowedEnvVars",
    "[hooks] http: env var $B not in httpHookAllowedEnvVars",
  ]);
});

test("uses the last header spelling and leaves framing to the sender", (t) => {
  // arrange
  const decl = {
    type: "http",
    headers: {
      "cOntent-Length": "123",
      "TRANSFER-encoding": "chunked",
      Host: "first",
      HOST: "second",
      ["__proto__"]: "literal",
    },
  };
  const diagnostics = captureDebugLog(t);

  // act
  const headers = httpHookHeaders(decl, undefined, {});

  // assert
  assert.ok(headers);
  assert.strictEqual(Object.getPrototypeOf(headers), null);
  assert.deepStrictEqual({ ...headers }, { host: "second", ["__proto__"]: "literal" });
  assert.deepStrictEqual(diagnostics, [
    "[hooks] http: ignored framing header content-length",
    "[hooks] http: ignored framing header transfer-encoding",
  ]);
});

for (const fields of [
  { headers: null },
  { headers: [] },
  { headers: 1 },
  { headers: { "bad name": "x" } },
  { headers: { X: 2 } },
  { allowedEnvVars: "A" },
  { allowedEnvVars: ["A", 1] },
]) {
  test(`rejects ${JSON.stringify(fields)}`, () => {
    // arrange
    const decl = { type: "http", ...fields };

    // act
    const headers = httpHookHeaders(decl, undefined, {});

    // assert
    assert.strictEqual(headers, undefined);
  });
}
