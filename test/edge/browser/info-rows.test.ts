/** @fileoverview The lines that state what a plugin holds, needs and leaves unknown. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  componentSummary,
  infoRows,
  pageNote,
} from "../../../extensions/pi-claude-marketplace/edge/browser/info-rows.ts";

import type { PluginEntry } from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type { HookSummaryEntry } from "../../../extensions/pi-claude-marketplace/shared/concerns/hooks.ts";
import type {
  PluginInfoComponentsResolved,
  PluginInfoRow,
} from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

function plugin(overrides: Partial<PluginEntry> = {}): PluginEntry {
  return {
    name: "app",
    displayName: undefined,
    marketplace: "tools",
    version: "1.0.0",
    description: undefined,
    status: "partially-available",
    installed: false,
    scope: "project",
    layer: "none",
    toggleLocal: false,
    ...overrides,
  };
}

type Resolved = Extract<PluginInfoRow, { componentsResolved: true }>;
function resolved(
  components: PluginInfoComponentsResolved["components"],
  overrides: Partial<Resolved> = {},
): PluginInfoRow {
  return {
    name: "app",
    status: "partially-available",
    componentsResolved: true,
    components,
    ...overrides,
  };
}

function unresolved(
  overrides: Partial<Extract<PluginInfoRow, { componentsResolved: false }>> = {},
): PluginInfoRow {
  return { name: "app", status: "remote", componentsResolved: false, ...overrides };
}

const lenient = (event: string, supported: boolean, matcher?: string): HookSummaryEntry => ({
  kind: "lenient",
  event,
  supported,
  ...(matcher !== undefined && { matcher }),
});

/** The lines of Info below the description. */
const facts = (info: PluginInfoRow, overrides: Partial<PluginEntry> = {}) =>
  infoRows({ plugin: plugin(overrides), info }, "info").slice(4);

const hostile = "a\u001b[2J\nb\u202ec";
const harmless = "a [2J b c";

describe("infoRows", () => {
  test("PBC-04: a kind with one kept and one left-out part names both", () => {
    // arrange
    const info = resolved({
      hooks: [{ event: "PreToolUse", matcher: "Bash" }, lenient("Notification", false)],
      mcp: [
        { name: "plugin:app:web" },
        { name: "plugin:app:live", unsupportedFeature: "ws" },
        { name: "plugin:app:a:b", registeredName: "ab", unsupportedFeature: "sse" },
      ],
      skills: ["app-skill"],
    });

    // act
    const lines = facts(info);

    // assert
    assert.deepStrictEqual(lines, [
      "Skills · supported",
      "Hooks · supported",
      "MCP servers · supported",
      "⊖ Hook: Notification · unsupported",
      "⊖ MCP server: live · unsupported \u2014 ws",
      "⊖ MCP server: a:b · unsupported \u2014 sse",
    ]);
  });

  test("PBC-04: a kind with left-out parts alone never reads as supported", () => {
    // arrange
    const info = resolved({
      agents: [],
      hooks: [lenient("Notification", false)],
      mcp: [{ name: "plugin:app:live", unsupportedFeature: "ws" }],
    });

    // act
    const lines = facts(info);

    // assert
    assert.deepStrictEqual(lines, [
      "⊖ Hook: Notification · unsupported",
      "⊖ MCP server: live · unsupported \u2014 ws",
    ]);
  });

  for (const { title, supported, reasons, lines } of [
    {
      title: "an event that Pi has and the reason about hooks",
      supported: true,
      reasons: ["unsupported hooks"] as const,
      lines: ["⊖ Hook: PreToolUse(Bash) · unsupported", { inspection: "⊘ unsupported hooks" }],
    },
    {
      title: "an event that Pi has and another reason",
      supported: true,
      reasons: ["malformed mcp"] as const,
      lines: [{ inspection: "⊘ malformed mcp" }],
    },
    { title: "an event that Pi has and no reason", supported: true, reasons: undefined, lines: [] },
    {
      title: "an event that Pi lacks and another reason",
      supported: false,
      reasons: ["malformed mcp"] as const,
      lines: ["⊖ Hook: PreToolUse(Bash) · unsupported", { inspection: "⊘ malformed mcp" }],
    },
  ]) {
    test("PBC-04: a hook that Pi would not run, with " + title, () => {
      // arrange
      const info = resolved(
        { hooks: [lenient("PreToolUse", supported, "Bash")] },
        reasons && { reasons },
      );

      // act
      const actual = facts(info);

      // assert
      assert.deepStrictEqual(actual, lines);
    });
  }

  test("PBC-04: a remote plugin says once that its compatibility is unknown", () => {
    // arrange
    const info = unresolved({ dependencies: ["lib@tools", "lint@tools"] });

    // act
    const lines = infoRows(
      { plugin: plugin({ status: "remote", version: undefined }), info },
      "info",
    );

    // assert
    assert.deepStrictEqual(lines, [
      { inspection: "◌ app@tools [project]" },
      "Version: unknown",
      "Status: remote",
      "No description provided.",
      "Dependencies: lib@tools, lint@tools",
      "Compatibility unknown until the source is fetched.",
    ]);
  });

  test("PBC-04: an unread plugin names its reason and no component", () => {
    // arrange
    const info = unresolved({ status: "available", reasons: ["unreadable"] });

    // act
    const lines = facts(info, { status: "available" });

    // assert
    assert.deepStrictEqual(lines, [{ inspection: "⊘ unreadable" }]);
  });

  for (const { title, note, lines } of [
    {
      title: "stays without a note about the options",
      note: "Some files skipped",
      lines: [{ inspection: "⊘ options not set" }, "Some files skipped"],
    },
    {
      title: "goes for the note about one option",
      note: 'required option "token" has no default, so it is not set',
      lines: ['required option "token" has no default, so it is not set'],
    },
    {
      title: "goes for the note about several options",
      note: 'required options "a", "b" have no default, so they are not set',
      lines: ['required options "a", "b" have no default, so they are not set'],
    },
  ]) {
    test("the reason about options " + title, () => {
      // arrange
      const info = resolved({}, { reasons: ["options not set"], notes: [note] });

      // act
      const actual = facts(info);

      // assert
      assert.deepStrictEqual(actual, lines);
    });
  }

  for (const { status, installed, reasons, lines } of [
    {
      status: "available",
      installed: false,
      reasons: ["installs disabled"],
      lines: [{ inspection: "⊘ installs disabled" }],
    },
    { status: "disabled", installed: true, reasons: ["installs disabled"], lines: [] },
    {
      status: "disabled",
      installed: true,
      reasons: ["source missing"],
      lines: [{ inspection: "⊘ source missing" }],
    },
  ] as const) {
    test("Info of a plugin that is " + status + " with the reason " + String(reasons), () => {
      // arrange
      const info = resolved({}, { reasons });

      // act
      const actual = facts(info, { status, installed });

      // assert
      assert.deepStrictEqual(actual, lines);
    });
  }

  const companions = [
    { companion: "mcp", missing: false },
    { companion: "pi-dynamic-workflows", missing: true },
    { companion: "pi-subagents", missing: true },
  ] as const;
  test("Info names the missing companions before the loaded one and the dependencies", () => {
    // arrange
    const info = resolved({}, { requires: companions, dependencies: ["lib@tools"] });

    // act
    const lines = facts(info);

    // assert
    assert.deepStrictEqual(lines, [
      "{requires pi-dynamic-workflows} Runtime requirement; installation can proceed.",
      "{requires pi-subagents} Runtime requirement; installation can proceed.",
      "Requires mcp",
      "Dependencies: lib@tools",
    ]);
  });

  for (const status of ["available", "unavailable"] as const) {
    test("Info of a plugin that is " + status + " lists its dependencies", () => {
      // arrange
      const detail = (dependencies: string[]) => resolved({}, { dependencies });

      // act
      const [some, none] = [["lib@tools", "lint@tools"], []].map((dependencies) =>
        facts(detail(dependencies), { status }),
      );

      // assert
      assert.equal(some?.[0], "Dependencies: lib@tools, lint@tools");
      assert.deepStrictEqual(none, some?.slice(1));
    });
  }

  test("Info of an unavailable plugin ends with what Partial cannot do", () => {
    // arrange
    const info = unresolved({ status: "unavailable", reasons: ["source missing", "lsp"] });

    // act
    const lines = infoRows({ plugin: plugin({ status: "unavailable" }), info }, "info");

    // assert
    assert.deepStrictEqual(lines, [
      { inspection: "⊘ app@tools [project]" },
      "Version: 1.0.0",
      "Status: unavailable",
      "No description provided.",
      { inspection: "⊘ source missing" },
      { inspection: "⊘ lsp" },
      "Partial cannot override this unavailable result.",
    ]);
  });

  test("the install form shows a missing companion and no loaded one, reason or dependency", () => {
    // arrange
    const info = resolved(
      { skills: ["app-skill"] },
      {
        description: "Runs.",
        notes: ["A note."],
        reasons: ["lsp"],
        requires: companions,
        dependencies: ["lib@tools"],
      },
    );

    // act
    const lines = infoRows({ plugin: plugin({ status: "available" }), info }, "install");

    // assert
    assert.deepStrictEqual(lines, [
      "○ app@tools",
      "Status: available · Version: 1.0.0",
      "Skills · supported",
      "A note.",
      "{requires pi-dynamic-workflows} Runtime requirement; installation can proceed.",
      "{requires pi-subagents} Runtime requirement; installation can proceed.",
      "Runs.",
    ]);
  });

  test("T-02-14: text of a plugin cannot bring a control sequence or a line of its own", () => {
    // arrange
    const info = resolved(
      {
        hooks: [lenient(hostile, false, hostile)],
        mcp: [{ name: "plugin:app:" + hostile, unsupportedFeature: hostile }],
      },
      { dependencies: [hostile], notes: [`required option "${hostile}" has no default`] },
    );

    // act
    const lines = facts(info);

    // assert
    assert.deepStrictEqual(lines, [
      "⊖ Hook: " + harmless + "(" + harmless + ") · unsupported",
      "⊖ MCP server: " + harmless + " · unsupported \u2014 " + harmless,
      'required option "' + harmless + '" has no default',
      "Dependencies: " + harmless,
    ]);
  });
});

describe("componentSummary", () => {
  const left = {
    hooks: [lenient("Notification", false)],
    mcp: [{ name: "plugin:app:live", unsupportedFeature: "ws" }],
  };
  for (const { title, installed, components, expected } of [
    {
      title: "an offer in part",
      installed: false,
      components: { ...left, skills: ["app-skill"] },
      expected: "Components: Skills · unsupported: Hook: Notification, MCP server: live",
    },
    {
      title: "an installation in part",
      installed: true,
      components: { ...left, agents: ["helper"], skills: ["app-skill"] },
      expected:
        "Installed components: Skills, Agents · unsupported: Hook: Notification, MCP server: live",
    },
    {
      title: "a whole offer",
      installed: false,
      components: { skills: ["app-skill"] },
      expected: "Components: Skills",
    },
    {
      title: "nothing that Pi runs",
      installed: true,
      components: left,
      expected: "Unsupported components: Hook: Notification, MCP server: live",
    },
    { title: "no component", installed: false, components: {}, expected: "" },
  ]) {
    test("PBC-04: the page of a plugin sums up " + title, () => {
      // arrange
      const detail = { plugin: plugin({ installed }), info: resolved(components) };

      // act
      const summary = componentSummary(detail);

      // assert
      assert.equal(summary, expected);
    });
  }
});

describe("pageNote", () => {
  for (const { status, reasons, note } of [
    { status: "unavailable", reasons: ["source missing", "lsp"], note: "source missing" },
    { status: "unavailable", reasons: undefined, note: "Unavailable; see Info." },
    {
      status: "partially-installed",
      reasons: ["lsp"],
      note: "Installed without its unsupported content; see Info.",
    },
    { status: "partially-available", reasons: ["lsp"], note: "" },
    { status: "installed", reasons: undefined, note: "" },
  ] as const) {
    test("a plugin that is " + status + " with " + String(reasons) + " says " + note, () => {
      // arrange
      const info = resolved({}, reasons && { reasons });

      // act
      const actual = pageNote({ plugin: plugin({ status }), info });

      // assert
      assert.equal(actual, note);
    });
  }
});
