// test/architecture/mcp-config-notices.test.ts
//
// Byte-equality lock for the MCP config file notices (AFILE-04, AFILE-02).
// `notifyMcpConfigNotices` emits the raw `mcp-config-notices` kind (WIRE-01),
// outside the structured NotificationMessage entrypoint, so the catalog-uat
// walk and the notify-grammar invariant never drive it. This dedicated lock
// reads the `mcp-comments-dropped`, `mcp-config-left-unchanged`,
// `mcp-override-kept`, `mcp-variables-missing`, `mcp-credentials-blanked`,
// `mcp-tool-rules-unenforced`, the four `mcp-ca-file-removed`,
// `mcp-entry-fields-dropped`, the three `mcp-server-name-taken`, the three
// `mcp-agent-grant-left-out` and the nine `mcp-option-blocked` blocks from
// docs/output-catalog.md and asserts that the tui text strategy emits each one
// byte for byte, in one warning-severity call, with a non-empty summary line
// followed by a blank line (AFILE-06, AVAR-04, AVAR-05, ANAME-07, D-PG9-14,
// D-PG10-11, D-PG10-21, D-PO5-03, D-PO5-04). In json mode the same notice
// arrives as one schema-valid entry (JOUT-01).

import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";

import { notifyMcpConfigNotices } from "../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { createJsonCapture } from "../edge/json-capture.ts";
import { runWithNothingLoaded } from "../shared/notification-run-seeds.ts";

import { readCatalogBlock } from "./catalog-block.ts";

import type { NotificationContext } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { McpConfigNotice } from "../../extensions/pi-claude-marketplace/shared/notification-types.ts";

interface CatalogNoticeRow {
  readonly state: string;
  readonly notice: McpConfigNotice;
  /** The notice in the json entry, when it lacks a member that only the text reads. */
  readonly wire?: McpConfigNotice;
}

// Each catalog block documents the notice named beside it.
const CATALOG_NOTICE_ROWS: readonly CatalogNoticeRow[] = [
  {
    state: "mcp-comments-dropped",
    notice: { kind: "comments-dropped", scope: "user", file: "mcp-adapter.json" },
  },
  {
    state: "mcp-config-left-unchanged",
    notice: { kind: "left-unchanged", scope: "project", file: "mcp-adapter.json" },
  },
  {
    state: "mcp-override-kept",
    notice: {
      kind: "override-kept",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      fields: ["requestTimeoutMs", "env"],
    },
  },
  {
    state: "mcp-variables-missing",
    notice: {
      kind: "variables-missing",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      names: ["DD_API_KEY", "DD_SITE"],
    },
  },
  {
    state: "mcp-credentials-blanked",
    notice: {
      kind: "credentials-blanked",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      names: ["ANTHROPIC_API_KEY"],
    },
  },
  {
    state: "mcp-tool-rules-unenforced",
    notice: {
      kind: "tool-rules-unenforced",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      fields: ["tools[].permission_policy", "toolPermissions"],
    },
  },
  {
    state: "mcp-ca-file-removed",
    notice: {
      kind: "ca-file-removed",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      reason: "not-https",
    },
  },
  {
    state: "mcp-ca-file-removed-origin-changed",
    notice: {
      kind: "ca-file-removed",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      reason: "origin-changed",
    },
  },
  {
    state: "mcp-ca-file-removed-url-unresolved",
    notice: {
      kind: "ca-file-removed",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      reason: "url-unresolved",
    },
  },
  {
    state: "mcp-ca-file-removed-entry-removed",
    notice: {
      kind: "ca-file-removed",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      reason: "entry-removed",
    },
  },
  {
    state: "mcp-entry-fields-dropped",
    notice: {
      kind: "entry-fields-dropped",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      fields: ["caFile", "directTools"],
    },
  },
  {
    state: "mcp-server-name-taken",
    notice: {
      kind: "server-name-taken",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      holder: "user-file",
    },
  },
  {
    state: "mcp-server-name-taken-installation",
    notice: {
      kind: "server-name-taken",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      holder: "installation",
    },
  },
  {
    state: "mcp-server-name-taken-other",
    notice: {
      kind: "server-name-taken",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_srv_",
      holder: "other",
    },
  },
  {
    state: "mcp-agent-grant-left-out",
    notice: {
      kind: "agent-grant-left-out",
      scope: "user",
      plugin: "demo",
      server: "plugin_demo_stub_",
      agent: "demo:runner",
      serverTool: "mcp__plugin_demo_stub_",
      tools: ["echo", "ping"],
      starts: true,
    },
  },
  {
    state: "mcp-agent-grant-left-out-denied",
    notice: {
      kind: "agent-grant-left-out",
      scope: "project",
      plugin: "demo",
      server: "plugin_demo_stub_",
      agent: "demo:runner",
      serverTool: "mcp__plugin_demo_stub_",
      tools: [],
      starts: true,
    },
  },
  {
    state: "mcp-agent-grant-left-out-no-start",
    notice: {
      kind: "agent-grant-left-out",
      scope: "user",
      plugin: "demo",
      server: "plugin_demo_stub_",
      agent: "demo:runner",
      serverTool: "mcp__plugin_demo_stub_",
      tools: ["echo"],
      starts: false,
    },
  },
  {
    state: "mcp-option-blocked-unreadable",
    notice: {
      kind: "option-blocked",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "srv",
      marketplace: "mp",
      names: ["token", "mode"],
      reason: "unreadable",
    },
  },
  {
    state: "mcp-option-blocked-refused",
    notice: {
      kind: "option-blocked",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "srv",
      marketplace: "mp",
      names: ["count"],
      reason: "refused",
    },
  },
  {
    state: "mcp-option-blocked-too-long",
    notice: {
      kind: "option-blocked",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "srv",
      marketplace: "mp",
      names: ["note"],
      reason: "too-long",
    },
  },
  {
    state: "mcp-option-blocked",
    notice: {
      kind: "option-blocked",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "srv",
      marketplace: "mp",
      names: ["token"],
      reason: "unset",
    },
  },
  {
    state: "mcp-option-blocked-secret",
    notice: {
      kind: "option-blocked",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      marketplace: "mp",
      server: "srv",
      names: ["token"],
      reason: "secret",
    },
  },
  {
    state: "mcp-option-blocked-undeclared",
    notice: {
      kind: "option-blocked",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      marketplace: "mp",
      server: "srv",
      names: ["region"],
      reason: "unset",
      undeclared: ["region"],
    },
  },
  {
    state: "mcp-option-blocked-undeclared-saved",
    notice: {
      kind: "option-blocked",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      marketplace: "mp",
      server: "srv",
      names: ["region"],
      reason: "too-long",
      undeclared: ["region"],
    },
  },
  {
    state: "mcp-option-blocked-home-path",
    notice: {
      kind: "option-blocked",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "srv",
      marketplace: "mp",
      names: ["tool"],
      reason: "home-path",
    },
  },
  {
    state: "mcp-option-blocked-unreadable-secrets",
    notice: {
      kind: "option-blocked",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "srv",
      marketplace: "mp",
      names: ["token"],
      reason: "unreadable",
      unread: ["claude-plugins.secrets.json"],
    },
    wire: {
      kind: "option-blocked",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "srv",
      marketplace: "mp",
      names: ["token"],
      reason: "unreadable",
    },
  },
];

type NotifyArguments = [message: string, severity?: string];

function emit(t: TestContext, notice: McpConfigNotice): readonly NotifyArguments[] {
  const notify = t.mock.fn<(...args: NotifyArguments) => void>();
  const ctx: NotificationContext = { mode: "tui", hasUI: true, ui: { notify } };
  notifyMcpConfigNotices(ctx, runWithNothingLoaded(), [notice]);
  return notify.mock.calls.map((call) => call.arguments);
}

for (const { state, notice, wire = notice } of CATALOG_NOTICE_ROWS) {
  test(`AFILE-04: the ${state} notice is one warning-severity call`, (t) => {
    // act
    const calls = emit(t, notice);

    // assert
    assert.deepStrictEqual(
      calls.map((args) => args[1]),
      ["warning"],
    );
  });

  test(`AFILE-04: the ${state} notice opens with a summary line and a blank line`, (t) => {
    // act
    const [message] = emit(t, notice)[0] ?? [""];

    // assert
    assert.match(message, /^[^\n]+\n\n[^\n]/);
  });

  test(`AFILE-04: the ${state} notice is byte-equal to its catalog block`, async (t) => {
    // arrange
    const expectedMessage = await readCatalogBlock(state);

    // act
    const [message] = emit(t, notice)[0] ?? [""];

    // assert
    assert.strictEqual(message, expectedMessage);
  });

  test(`JOUT-01: the ${state} notice is one schema-valid entry in json mode`, () => {
    // arrange
    const capture = createJsonCapture();
    const ctx = {
      mode: "json",
      hasUI: false,
      get ui() {
        return capture.ui;
      },
    };

    // act
    notifyMcpConfigNotices(ctx, { ...runWithNothingLoaded(), entrySink: capture.entrySink }, [
      notice,
    ]);

    // assert
    assert.deepStrictEqual(
      capture.entries.map((entry) => entry.payload),
      [
        {
          schemaVersion: 1,
          origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
          severity: "warning",
          needsReload: false,
          kind: "mcp-config-notices",
          notices: [wire],
        },
      ],
    );
    capture.assertValid();
  });
}
