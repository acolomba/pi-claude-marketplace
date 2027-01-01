import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { describe, test } from "node:test";

import {
  NODE_PROCESS_HOST,
  type ProcessSpawn,
} from "../../extensions/pi-claude-marketplace/platform/process-run.ts";
import {
  helperHeaders,
  mcpHelperHeaders,
  producerDirectory,
} from "../../extensions/pi-claude-marketplace/platform/source-command.ts";

import { createProcessFake } from "./process-fake.ts";

function shell(platform: NodeJS.Platform = "linux") {
  const child = createProcessFake();
  const launcher = { spawn: child.spawn, host: { ...NODE_PROCESS_HOST, platform } };
  return { child, request: { launcher, home: "/home", command: "lookup", env: {} } };
}

describe("producerDirectory", () => {
  test("runs the producer from home and reads one directory", async () => {
    // arrange
    const request = {
      command: "pwd",
      home: homedir(),
      env: {},
      launcher: { spawn: spawn as ProcessSpawn, host: NODE_PROCESS_HOST },
    };
    const home = await realpath(request.home);

    // act
    const directory = await producerDirectory(request);

    // assert
    assert.strictEqual(directory, home);
  });

  for (const options of [{ timeout: 0 }, { timeout: 601 }, { timeout: 1.5 }, { mode: "link" }]) {
    test("refuses " + JSON.stringify(options) + " before launch", async () => {
      // arrange
      const { child, request } = shell();

      // act
      await assert.rejects(
        producerDirectory({ ...request, ...options }),
        new Error("Invalid plugin source command options."),
      );

      // assert
      assert.deepStrictEqual(child.launches(), []);
    });
  }

  for (const directory of [
    "",
    "relative",
    "//server/share",
    "\\\\server\\share",
    "/one\n/two",
    "/one\r/two",
    "/one\0two",
  ]) {
    test("refuses " + JSON.stringify(directory) + " without revealing the output", async () => {
      // arrange
      const { child, request } = shell();

      // act
      const root = producerDirectory(request);
      child.writeStdout(directory);
      child.close(0);

      // assert
      await assert.rejects(root, new Error("The command must print one absolute local directory."));
    });
  }

  for (const { timeout, seconds } of [
    { timeout: 1, seconds: 1 },
    { timeout: 600, seconds: 600 },
    { seconds: 60 },
  ]) {
    test(`stops a producer after ${seconds} s`, async (t) => {
      // arrange
      const { child, request } = shell();
      t.mock.timers.enable({ apis: ["setTimeout"] });

      // act
      const root = producerDirectory({ ...request, ...(timeout !== undefined && { timeout }) });
      child.writeStdout("/private");
      t.mock.timers.tick(seconds * 1000 - 1);
      const before = child.kills();
      t.mock.timers.tick(1);
      child.close(0);
      t.mock.timers.tick(500);
      t.mock.timers.tick(500);

      // assert
      await assert.rejects(root, new Error("The plugin source command failed."));
      assert.deepStrictEqual(before, []);
      assert.deepStrictEqual(child.kills(), ["SIGTERM", "SIGKILL"]);
    });
  }

  test("discards a path when cancelled during the run", async (t) => {
    // arrange
    const { child, request } = shell();
    const controller = new AbortController();
    t.mock.timers.enable({ apis: ["setTimeout"] });

    // act
    const root = producerDirectory({ ...request, signal: controller.signal });
    child.writeStdout("/private");
    controller.abort();
    child.close(0);
    t.mock.timers.tick(500);
    t.mock.timers.tick(500);

    // assert
    await assert.rejects(root, new Error("The plugin source command failed."));
    assert.deepStrictEqual(child.kills(), ["SIGTERM", "SIGKILL"]);
  });

  test("starts the Windows command interpreter with the exact command", async () => {
    // arrange
    const { child, request } = shell("win32");

    // act
    const root = producerDirectory(request);
    child.writeStdout("/plugin path\r\n");
    child.close(0);

    // assert
    assert.strictEqual(await root, "/plugin path");
    assert.deepStrictEqual(child.launches(), [
      [
        "C:\\Windows\\System32\\cmd.exe",
        ["/d", "/s", "/c", "lookup"],
        {
          cwd: "/home",
          env: {},
          shell: false,
          stdio: ["ignore", "pipe", "pipe"],
          detached: false,
          windowsHide: true,
        },
      ],
    ]);
  });
});

function helper() {
  const { child, request } = shell();
  return {
    child,
    request: {
      ...request,
      agentDir: "/agent",
      plugin: "tools",
      url: "https://example.org/plugin?key=secret",
    },
  };
}

describe("helperHeaders", () => {
  for (const marketplaceScope of ["user", "project"] as const) {
    test("passes the credentials allowed for a " + marketplaceScope + " marketplace", async () => {
      // arrange
      const { child, request } = shell();
      const env = {
        PATH: "/bin",
        REGISTRY_TOKEN: "private",
        CLAUDE_CODE_MARKETPLACE_NAME: "stale",
      };
      const marketplaceUrl = "https://registry.example/tools.json";
      const marketplaceName = marketplaceScope === "project" ? "tools" : undefined;

      // act
      const headers = helperHeaders({
        ...request,
        env,
        agentDir: "/agent",
        marketplaceScope,
        marketplaceName,
        marketplaceUrl,
      });
      child.writeStdout('{"X-Test":"yes"}');
      child.close(0);

      // assert
      assert.deepStrictEqual(await headers, { "X-Test": "yes" });
      assert.deepStrictEqual(
        child.launches()[0]?.[2].env,
        marketplaceScope === "user"
          ? { PATH: "/bin", REGISTRY_TOKEN: "private", CLAUDE_CODE_MARKETPLACE_URL: marketplaceUrl }
          : {
              PATH: "/bin",
              CLAUDE_CODE_MARKETPLACE_NAME: "tools",
              CLAUDE_CODE_MARKETPLACE_URL: marketplaceUrl,
            },
      );
      assert.strictEqual(env.CLAUDE_CODE_MARKETPLACE_NAME, "stale");
    });
  }

  test("passes the target and removes credentials from the helper environment", async () => {
    // arrange
    const { child, request } = helper();
    const env = {
      PATH: "/bin",
      OPENAI_API_KEY: "key",
      TOKEN: "token",
      OTEL_EXPORTER_OTLP_HEADERS: "trace",
      github_pat_secret: "token",
      GH_PAT: "token",
      PGPASSFILE: "/home/.pgpass",
      DATABASE_URL: "postgres://db.example.org",
      REDIS_URL: "redis://db.example.org",
      SERVICE_DSN: "data source",
      SQL_CONNECTION_STRING: "connection",
      MYSQL_PWD: "pass",
      WEB_SERVICE: "https://user:pass@example.org",
      UNSET: undefined,
      CLAUDE_CODE_PLUGIN_NAME: "other",
    };

    // act
    const headers = helperHeaders({ ...request, env });
    child.writeStdout('{"Authorization":"Bearer token"}\n');
    child.close(0);

    // assert
    assert.deepStrictEqual(await headers, { Authorization: "Bearer token" });
    assert.deepStrictEqual(child.launches(), [
      [
        "/bin/sh",
        ["-c", "lookup"],
        {
          cwd: "/agent",
          env: {
            PATH: "/bin",
            UNSET: undefined,
            CLAUDE_CODE_PLUGIN_NAME: "tools",
            CLAUDE_CODE_PLUGIN_ARCHIVE_URL: "https://example.org/plugin?key=secret",
          },
          shell: false,
          stdio: ["ignore", "pipe", "pipe"],
          detached: true,
          windowsHide: true,
        },
      ],
    ]);
  });

  for (const output of ["null", "true", '["secret"]', '{"key":21}']) {
    test("refuses " + output + " as headers", async () => {
      // arrange
      const { child, request } = helper();

      // act
      const headers = helperHeaders(request);
      child.writeStdout(output);
      child.close(0);

      // assert
      await assert.rejects(
        headers,
        new Error("The archive helper must return an object of string headers."),
      );
    });
  }

  test("hides parse errors that include output", async () => {
    // arrange
    const { child, request } = helper();

    // act
    const headers = helperHeaders(request);
    child.writeStdout("{} secret");
    child.close(0);

    // assert
    await assert.rejects(headers, new Error("The archive helper did not return valid JSON."));
  });

  for (const { cause, code, stdout, stderr } of [
    { cause: "a nonzero exit", code: 1, stdout: "{}", stderr: "private" },
    { cause: "truncated stdout", code: 0, stdout: "{}" + " ".repeat(65535), stderr: "" },
    { cause: "truncated stderr", code: 0, stdout: "{}", stderr: "x".repeat(4097) },
  ]) {
    test("discards valid headers after " + cause, async () => {
      // arrange
      const { child, request } = helper();

      // act
      const headers = helperHeaders(request);
      child.writeStdout(stdout);
      child.writeStderr(stderr);
      child.close(code);

      // assert
      await assert.rejects(headers, new Error("The plugin source command failed."));
    });
  }
});

describe("mcpHelperHeaders", () => {
  for (const [output, expected] of [
    ['{"X-Team":"blue"}', { "x-team": "blue" }],
    ['{"Invalid Name":"value"}', {}],
    ['{"X-Team":true}', {}],
    ["bad json", {}],
  ] as const) {
    test(`validates helper output ${output}`, async () => {
      // arrange
      const { child, request } = helper();
      const name = "plugin:demo:web";

      // act
      const headers = mcpHelperHeaders({
        ...request,
        name,
        pluginRoot: "/plugin",
        env: { CLAUDE_PLUGIN_DATA: "old", CLAUDE_CODE_OAUTH_TOKEN: "hidden" },
      });
      child.writeStdout(output);
      child.close(0);

      // assert
      assert.deepStrictEqual(await headers, expected);
      assert.deepStrictEqual(child.launches()[0]?.[2].env, {
        CLAUDE_PLUGIN_ROOT: "/plugin",
        CLAUDE_CODE_MCP_SERVER_NAME: name,
        CLAUDE_CODE_MCP_SERVER_URL: request.url,
      });
    });
  }
});
