import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  applyHeaderHelper,
  headerHelper,
  resetHeaderHelpers,
} from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/header-helper.ts";

import { session } from "./session-records.ts";

const url = "https://example.org";

test("The built-in server reuses literal headers until a reload", async (t) => {
  // arrange
  const { pluginRoot } = await session(t);
  const script = path.join(pluginRoot, "sign.cjs");
  const helper = headerHelper(
    { type: "http", headersHelper: "node sign.cjs" },
    pluginRoot,
    "demo",
    "web",
  );
  const owner = {};
  const first = { url, headers: { "X-Keep": "yes", "X-Team": "static" } };
  const second = { url };
  const fresh = { url };
  await writeFile(script, 'console.log(JSON.stringify({"X-Team":"!$HOME"}))');

  // act
  await applyHeaderHelper(owner, helper, first, "builtin");
  await writeFile(script, 'console.log(JSON.stringify({"X-Team":"new"}))');
  await applyHeaderHelper(owner, helper, second, "builtin");
  resetHeaderHelpers(owner);
  await applyHeaderHelper(owner, helper, fresh, "builtin");

  // assert
  assert.deepStrictEqual(first.headers, { "X-Keep": "yes", "x-team": "$!$$HOME" });
  assert.deepStrictEqual(second, { url, headers: { "x-team": "$!$$HOME" } });
  assert.deepStrictEqual(fresh, { url, headers: { "x-team": "new" } });
});

test("A helper's Authorization header replaces adapter OAuth", async (t) => {
  // arrange
  const { pluginRoot } = await session(t);
  const helper = headerHelper(
    { type: "http", headersHelper: "node sign.cjs" },
    pluginRoot,
    "demo",
    "web",
  );
  await writeFile(
    path.join(pluginRoot, "sign.cjs"),
    'console.log(JSON.stringify({Authorization:"Bearer sample"}))',
  );
  const config = { url, auth: "oauth" };

  // act
  await applyHeaderHelper({}, helper, config, "adapter");

  // assert
  assert.deepStrictEqual(config, { url, headers: { authorization: "Bearer sample" } });
});

test("Disabled servers skip the helper and command failure preserves static headers", async (t) => {
  // arrange
  const { pluginRoot } = await session(t);
  const script = path.join(pluginRoot, "sign.cjs");
  const helper = headerHelper(
    { type: "http", headersHelper: "node sign.cjs" },
    pluginRoot,
    "demo",
    "web",
  );
  const owner = {};
  const config = { url, headers: { "X-Team": "old" } };
  await writeFile(script, 'console.log(JSON.stringify({"X-Team":"wrong"}))');

  // act
  await applyHeaderHelper(owner, helper, { url, disabled: true }, "adapter");
  await applyHeaderHelper(owner, helper, {}, "builtin");
  await applyHeaderHelper(owner, headerHelper({}, pluginRoot, "demo", "web"), config, "builtin");
  await writeFile(script, "process.exit(1)");
  await applyHeaderHelper(owner, helper, config, "adapter");

  // assert
  assert.deepStrictEqual(config.headers, { "X-Team": "old" });
});

test("The helper sees no token and a URL with overlapping credentials fully redacted", async (t) => {
  // arrange
  const { pluginRoot } = await session(t);
  const previous = process.env.PI_CM_LONG_TOKEN;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.PI_CM_LONG_TOKEN;
    } else {
      process.env.PI_CM_LONG_TOKEN = previous;
    }
  });
  process.env.PI_CM_LONG_TOKEN = "t$1-long";
  const config = { url: url + "?team=t$1-long&org=t$1" };
  const helper = headerHelper(
    { type: "http", headersHelper: "node sign.cjs" },
    pluginRoot,
    "demo",
    "web",
  );
  await writeFile(
    path.join(pluginRoot, "sign.cjs"),
    'console.log(JSON.stringify({"X-URL":process.env.PI_CM_STEP_TOKEN || process.env.CLAUDE_CODE_MCP_SERVER_URL}))',
  );

  // act
  await applyHeaderHelper({}, helper, config, "builtin");

  // assert
  assert.deepStrictEqual(config, {
    url: url + "?team=t$1-long&org=t$1",
    headers: { "x-url": url + "?team=REDACTED&org=REDACTED" },
  });
});
