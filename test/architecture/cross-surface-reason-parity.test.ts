import assert from "node:assert/strict";
import test from "node:test";

import { classifyEntityShapeError } from "../../extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts";
import { PluginShapeError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { notify } from "../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import {
  narrowResolverNotes,
  narrowUnsupportedKinds,
} from "../../extensions/pi-claude-marketplace/shared/probe-classifiers.ts";
import { runWithSoftDeps } from "../shared/notification-run-seeds.ts";

import { makeCtx } from "./catalog-uat/mock-pi.ts";

import type {
  ContentReason,
  NotificationMessage,
} from "../../extensions/pi-claude-marketplace/shared/notification-types.ts";

/**
 * The install surface's reason narrowing is command-private, so parity is
 * measured on the public result it feeds: the `unavailable` row
 * `classifyEntityShapeError` composes from a thrown `not-installable` shape.
 * Every case states its expected reasons as an independent literal, and the
 * read-only surface is measured separately against that same literal, so
 * neither side is derived from the other.
 */
function installSurfaceReasons(
  notes: readonly string[],
  unsupportedKinds: readonly string[] = [],
  partialable = false,
): readonly ContentReason[] {
  const entityErrorRow = classifyEntityShapeError(
    new PluginShapeError({
      kind: "not-installable",
      plugin: "helper",
      reasons: notes,
      partialable,
      unsupportedKinds,
    }),
    { plugin: "helper", marketplace: "official", scope: "project" },
  );
  assert.ok(entityErrorRow, "a not-installable shape must classify to an entity error row");

  return entityErrorRow.reasons;
}

for (const { note, reason } of [
  {
    note: "hooks.json is not valid JSON: Unexpected token ] in JSON at position 5",
    reason: "unsupported hooks",
  },
  {
    note: "hooks.json failed schema validation: /description: expected array",
    reason: "unsupported hooks",
  },
  {
    note: "unsupported hooks: (a) regex matcher in PreToolUse: /foo.*/",
    reason: "unsupported hooks",
  },
  {
    note: "malformed hooks.json: hooks.json failed schema validation: /description: expected array",
    reason: "unsupported hooks",
  },
  {
    note: "malformed hooks.json: Path not found: ./lspServers/x.json (hooks)",
    reason: "unsupported hooks",
  },
  {
    note: "malformed hooks.json: Path escapes plugin directory: ./source/../../x.json (hooks)",
    reason: "unsupported hooks",
  },
  { note: "contains lspServers", reason: "lsp" },
  { note: "contains monitors", reason: "unsupported component" },
  { note: "contains mod", reason: "unsupported component" },
  { note: "contains hooks", reason: "unsupported hooks" },
  { note: "contains mcpServers", reason: "unsupported mcp" },
  { note: 'malformed mcp reference: file not found: "x.mcp.json"', reason: "malformed mcp" },
  {
    note: 'malformed mcp reference: invalid JSON in "x.mcp.json": Unexpected token n',
    reason: "malformed mcp",
  },
  { note: 'malformed mcp server "db": /timeout: must be integer', reason: "malformed mcp" },
  {
    note: 'malformed mcp server "lspServers": /timeout: must be integer',
    reason: "malformed mcp",
  },
  { note: 'malformed mcp server "source": /url: must be string', reason: "malformed mcp" },
  { note: "source dir does not exist: /mp/plugins/ghost", reason: "source missing" },
  {
    note: "source dir does not exist: /home/u/lspServers-kit/plugins/ghost",
    reason: "source missing",
  },
  { note: "plugin manifest resolves outside the plugin directory", reason: "unreadable manifest" },
  {
    note: 'malformed userConfig: userConfig option "mode": field "title" is missing',
    reason: "invalid manifest",
  },
  {
    note: 'malformed userConfig: userConfig option "lspServers" is not an object',
    reason: "invalid manifest",
  },
  {
    note: 'malformed userConfig: userConfig key "source" is not valid',
    reason: "invalid manifest",
  },
  {
    note: "required userConfig options have no default: lspServers, source",
    reason: "options not set",
  },
  {
    note: "Plugin demo has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.",
    reason: "invalid manifest",
  },
  {
    note: "Plugin lspServers-kit has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.",
    reason: "invalid manifest",
  },
  {
    note: "Plugin source-kit has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.",
    reason: "invalid manifest",
  },
  { note: "refused plugin.json name: must be string", reason: "invalid manifest" },
  { note: "malformed plugin.json: mcpServers: Invalid input", reason: "invalid manifest" },
  { note: "plugin.json is not valid JSON", reason: "unparseable" },
  { note: "malformed marketplace entry: source: Invalid input", reason: "invalid manifest" },
  { note: "malformed marketplace entry: mcpServers: Invalid input", reason: "invalid manifest" },
  { note: "malformed marketplace entry: lspServers: Invalid input", reason: "invalid manifest" },
  { note: "malformed marketplace entry: hooks: Invalid input", reason: "invalid manifest" },
  { note: "malformed marketplace entry: userConfig: Invalid input", reason: "invalid manifest" },
  { note: "some other unsupported source detail", reason: "unsupported source" },
  {
    note: "its marketplace entry path does not stay inside the marketplace directory (an absolute, climbing, network-shaped, backslash-containing or link-traversing entry, an entry of a fetched marketplace that resolves or opens outside its tree \u2014 or a relative entry in a url-catalog marketplace, which has no local directory)",
    reason: "unsupported source",
  },
] as const) {
  test(`keeps the install and read-only note surfaces equal for ${reason}: ${note}`, () => {
    // arrange
    const notes = [note];

    // act
    const installReasons = installSurfaceReasons(notes);
    const readOnlyReasons = narrowResolverNotes(notes);

    // assert
    assert.deepStrictEqual(installReasons, [reason]);
    assert.deepStrictEqual(readOnlyReasons, [reason]);
    assert.deepStrictEqual(installReasons, readOnlyReasons);
  });
}

test("keeps structural multi-defect reasons equal on install and read-only surfaces", () => {
  // arrange
  const notes = ['malformed mcp reference: file not found: "x.mcp.json"', "contains monitors"];

  // act
  const installReasons = installSurfaceReasons(notes, [], false);
  const readOnlyReasons = narrowResolverNotes(notes);

  // assert
  assert.deepStrictEqual(installReasons, ["malformed mcp", "unsupported source"]);
  assert.deepStrictEqual(readOnlyReasons, ["malformed mcp", "unsupported source"]);
  assert.deepStrictEqual(installReasons, readOnlyReasons);
});

test("D-90-05: keeps the kind reasons of an unavailable plugin equal on install and read-only surfaces", () => {
  // arrange
  const notes = ["contains hooks", "contains lspServers"];

  // act
  const installReasons = installSurfaceReasons(notes, [], false);
  const readOnlyReasons = narrowResolverNotes(notes);

  // assert
  assert.deepStrictEqual(installReasons, ["unsupported hooks", "lsp"]);
  assert.deepStrictEqual(readOnlyReasons, ["unsupported hooks", "lsp"]);
  assert.deepStrictEqual(installReasons, readOnlyReasons);
});

for (const { kind, note, reason } of [
  { kind: "lspServers", note: "contains lspServers", reason: "lsp" },
  { kind: "monitors", note: "contains monitors", reason: "unsupported component" },
  { kind: "themes", note: "contains themes", reason: "unsupported component" },
  {
    kind: "userConfig",
    note: "required userConfig options have no default: lspServers, source",
    reason: "options not set",
  },
] as const) {
  test(`keeps the install, list, and info component surfaces equal for ${kind}`, () => {
    // arrange
    const kinds = [kind];
    const notes = [note];

    // act
    const installReasons = installSurfaceReasons(notes, kinds, true);
    const listAndInfoReasons = narrowUnsupportedKinds(kinds);

    // assert
    assert.deepStrictEqual(installReasons, [reason]);
    assert.deepStrictEqual(listAndInfoReasons, [reason]);
    assert.deepStrictEqual(installReasons, listAndInfoReasons);
  });
}

test("keeps multi-component install, list, and info markers in the same order", () => {
  // arrange
  const kinds = ["lspServers", "themes"];
  const notes = ["contains lspServers", "contains themes"];

  // act
  const installReasons = installSurfaceReasons(notes, kinds, true);
  const listAndInfoReasons = narrowUnsupportedKinds(kinds);

  // assert
  assert.deepStrictEqual(installReasons, ["lsp", "unsupported component"]);
  assert.deepStrictEqual(listAndInfoReasons, ["lsp", "unsupported component"]);
  assert.deepStrictEqual(installReasons, listAndInfoReasons);
});

test("ANAME-07: keeps a typed mcpServers marker equal on install, list, and info surfaces", () => {
  // arrange
  const kinds = ["mcpServers"];

  // act
  const installReasons = installSurfaceReasons([], kinds, true);
  const listAndInfoReasons = narrowUnsupportedKinds(kinds);

  // assert
  assert.deepStrictEqual(installReasons, ["unsupported mcp"]);
  assert.deepStrictEqual(listAndInfoReasons, ["unsupported mcp"]);
  assert.deepStrictEqual(installReasons, listAndInfoReasons);
});

test("keeps a typed hooks marker equal on install, list, and info surfaces", () => {
  // arrange
  const kinds = ["hooks"];

  // act
  const installReasons = installSurfaceReasons([], kinds, true);
  const listAndInfoReasons = narrowUnsupportedKinds(kinds);

  // assert
  assert.deepStrictEqual(installReasons, ["unsupported hooks"]);
  assert.deepStrictEqual(listAndInfoReasons, ["unsupported hooks"]);
  assert.deepStrictEqual(installReasons, listAndInfoReasons);
});

test("keeps structural hooks notes on the shared note axis", () => {
  // arrange
  const notes = [
    "malformed hooks.json: hooks.json failed schema validation: /description: expected array",
  ];

  // act
  const installReasons = installSurfaceReasons(notes);
  const readOnlyReasons = narrowResolverNotes(notes);

  // assert
  assert.deepStrictEqual(installReasons, ["unsupported hooks"]);
  assert.deepStrictEqual(readOnlyReasons, ["unsupported hooks"]);
  assert.deepStrictEqual(installReasons, readOnlyReasons);
});

// XSURF-03 cross-surface byte-parity for the RENDERED reason brace. The two
// arms above compare reason ARRAYS; this one compares the `{…}` segment
// `notify()` composes from an identical array, so a divergence in ordering,
// separator, or a dropped kind is caught on top of array equality. Both
// surfaces are driven from ONE `narrowUnsupportedKinds` result -- the seam the
// `list` row uses -- rather than the install-path reason narrowing,
// which also folds in note-derived reasons and could diverge.

const PARTIALLY_UPGRADABLE_BRACE = /\(partially-upgradable\) (\{[^}]*\})/;

/**
 * Renders one message through the strict catalog notification boundary and
 * returns its `(partially-upgradable) {…}` brace.
 */
function renderPartiallyUpgradableBrace(message: NotificationMessage): string {
  const boundary = makeCtx();
  const run = runWithSoftDeps({
    piSubagentsLoaded: true,
    mcpImplementation: "adapter",
    workflowEngineLoaded: false,
  });

  notify(boundary.ctx, run, message);

  boundary.verifyContext();
  const body = boundary.notifications[0]?.message;
  assert.ok(body !== undefined, "the strict boundary must capture one notification");
  const brace = PARTIALLY_UPGRADABLE_BRACE.exec(body)?.[1];
  assert.ok(brace !== undefined, `expected a (partially-upgradable) {…} brace in:\n${body}`);

  return brace;
}

test("keeps the update-decline and list partially-upgradable reason braces byte-identical", () => {
  // arrange -- one seam result feeds both surfaces, so any difference can only
  // come from how each arm composes the brace.
  const reasons = narrowUnsupportedKinds(["lspServers", "themes"]);
  const row = { status: "partially-upgradable", name: "hello", version: "1.0.0", reasons } as const;

  // act -- the list-inventory row carries no `partialHint` (no trailer); the
  // update-decline row carries one (trailer plus warning severity).
  const listBrace = renderPartiallyUpgradableBrace({
    marketplaces: [{ name: "mp", scope: "project", plugins: [row] }],
  });
  const declineBrace = renderPartiallyUpgradableBrace({
    label: "Plugin update",
    cardinality: "single",
    marketplaces: [
      {
        name: "mp",
        scope: "project",
        plugins: [{ ...row, partialHint: true, severity: "warning", needsReload: false }],
      },
    ],
  });

  // assert
  assert.strictEqual(
    declineBrace,
    listBrace,
    "the update-decline reason brace must be byte-identical to the list partially-upgradable brace",
  );
});
