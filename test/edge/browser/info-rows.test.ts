/** @fileoverview The lines that state what a plugin holds, needs and leaves unknown. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isDeepStrictEqual } from "node:util";

import {
  componentSummary,
  infoRows,
  omissionRows,
  pageNote,
} from "../../../extensions/pi-claude-marketplace/edge/browser/info-rows.ts";

import type { PluginEntry } from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type { HookSummaryEntry } from "../../../extensions/pi-claude-marketplace/shared/concerns/hooks.ts";
import type {
  McpServerStatus,
  McpServerSummaryEntry,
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
    isDependency: false,
    fetchable: false,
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

describe("omissionRows", () => {
  test("names each omitted hook on the form", () => {
    // arrange
    const info = resolved({
      hooks: [lenient("ConfigChange", false), lenient("CwdChanged", false)],
    });

    // act
    const rows = omissionRows(info);

    // assert
    assert.deepEqual(rows, [
      "⊖ Hook: ConfigChange · unsupported",
      "⊖ Hook: CwdChanged · unsupported",
    ]);
  });
});

describe("infoRows", () => {
  test("PBC-04: a kind with one kept and one left-out part names both", () => {
    // arrange
    const info = resolved({
      hooks: [{ event: "PreToolUse", matcher: "Bash" }, lenient("ConfigChange", false)],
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
      "⊖ Hook: ConfigChange · unsupported",
      "⊖ MCP server: live · unsupported \u2014 ws",
      "⊖ MCP server: a:b · unsupported \u2014 sse",
    ]);
  });

  test("PBC-04: a kind with left-out parts alone never reads as supported", () => {
    // arrange
    const info = resolved({
      agents: [],
      hooks: [lenient("ConfigChange", false)],
      mcp: [{ name: "plugin:app:live", unsupportedFeature: "ws" }],
    });

    // act
    const lines = facts(info);

    // assert
    assert.deepStrictEqual(lines, [
      "⊖ Hook: ConfigChange · unsupported",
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

  for (const { status, limits } of [
    { status: "remote", limits: ["Compatibility unknown until the source is fetched."] },
    { status: "available", limits: [] },
    { status: "partially-available", limits: [] },
  ] as const) {
    test("PBL-01: the form of a plugin that is " + status + " says what is unknown", () => {
      // arrange
      const entry = plugin({ status, version: undefined });

      // act
      const lines = infoRows({ plugin: entry, info: unresolved({ status }) }, "install");

      // assert
      assert.deepStrictEqual(lines.slice(2), [...limits, "No description provided."]);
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
  const lacking: McpServerSummaryEntry = {
    name: "plugin:app:api",
    unsetVariables: ["API_TOKEN"],
  };
  test("Info names the companions, then what a server lacks, then the dependencies", () => {
    // arrange
    const info = resolved(
      { mcp: [lacking] },
      { requires: companions, dependencies: ["lib@tools"] },
    );

    // act
    const lines = facts(info);

    // assert
    assert.deepStrictEqual(lines, [
      "MCP servers · supported",
      "{requires pi-dynamic-workflows} Runtime requirement; installation can proceed.",
      "{requires pi-subagents} Runtime requirement; installation can proceed.",
      "Requires mcp",
      "Runtime: MCP server: api · variables not set: API_TOKEN",
      "Dependencies: lib@tools",
    ]);
  });

  const stateRows: Record<McpServerStatus, readonly string[]> = {
    connected: [],
    "cached, connects on first use": [],
    "needs authentication": ["Runtime: MCP server: api · needs authentication"],
    "pending approval": ["Runtime: MCP server: api · pending approval"],
    disabled: ["Runtime: MCP server: api · disabled"],
    "not connected": ["Runtime: MCP server: api · not connected"],
    failed: ["Runtime: MCP server: api · failed"],
    "status unknown": ["Runtime: MCP server: api · status unknown"],
    "not loaded": ["Runtime: MCP server: api · not loaded"],
    "overridden by project scope": ["Runtime: MCP server: api · overridden by project scope"],
    "overridden by mcp.json": ["Runtime: MCP server: api · overridden by mcp.json"],
    "project not trusted": ["Runtime: MCP server: api · project not trusted"],
  };
  for (const [status, rows] of Object.entries(stateRows) as [
    McpServerStatus,
    readonly string[],
  ][]) {
    test(`PBC-04: Info gives a server in the state "${status}" ${rows.length} line(s)`, () => {
      // arrange
      const info = resolved({ mcp: [{ name: "plugin:app:api", status }] });

      // act
      const lines = facts(info, { status: "installed", installed: true });

      // assert
      assert.deepStrictEqual(lines, ["MCP servers · supported", ...rows]);
    });
  }

  const api = { name: "plugin:app:api" };
  const unsetVariables = ["API_HOST", "API_TOKEN"];
  const withheldVariables = ["ANTHROPIC_API_KEY"];
  for (const { title, mcp, rows } of [
    { title: "a server that lacks nothing", mcp: [api], rows: [] },
    {
      title: "variables that are not set",
      mcp: [{ ...api, unsetVariables }],
      rows: ["Runtime: MCP server: api · variables not set: API_HOST, API_TOKEN"],
    },
    {
      title: "withheld credentials",
      mcp: [{ ...api, withheldVariables }],
      rows: ["Runtime: MCP server: api · credentials it never gets: ANTHROPIC_API_KEY"],
    },
    {
      title: "both kinds of variables",
      mcp: [{ ...api, unsetVariables, withheldVariables }],
      rows: [
        "Runtime: MCP server: api · variables not set: API_HOST, API_TOKEN",
        "Runtime: MCP server: api · credentials it never gets: ANTHROPIC_API_KEY",
      ],
    },
    {
      title: "all facts of one server before those of the next",
      mcp: [
        { ...api, status: "not loaded" as const, unsetVariables, withheldVariables },
        { name: "plugin:app:a:b", status: "failed" as const, unsetVariables: ["PORT"] },
      ],
      rows: [
        "Runtime: MCP server: api · not loaded",
        "Runtime: MCP server: api · variables not set: API_HOST, API_TOKEN",
        "Runtime: MCP server: api · credentials it never gets: ANTHROPIC_API_KEY",
        "Runtime: MCP server: a:b · failed",
        "Runtime: MCP server: a:b · variables not set: PORT",
      ],
    },
  ]) {
    test("PBC-04: Info states " + title, () => {
      // arrange
      const info = resolved({ mcp });

      // act
      const lines = facts(info);

      // assert
      assert.deepStrictEqual(lines, ["MCP servers · supported", ...rows]);
    });
  }

  test("a plugin name with a colon stays out of the names of its servers", () => {
    // arrange
    const info = resolved(
      {
        mcp: [
          { name: "plugin:a:b:api", status: "not loaded" },
          { name: "plugin:a:b:live:1", unsupportedFeature: "ws" },
        ],
      },
      { name: "a:b" },
    );

    // act
    const lines = facts(info, { name: "a:b" });

    // assert
    assert.deepStrictEqual(lines, [
      "MCP servers · supported",
      "⊖ MCP server: live:1 · unsupported \u2014 ws",
      "Runtime: MCP server: api · not loaded",
    ]);
  });

  test("a server that Pi leaves out gets no Runtime line beside one that Pi writes", () => {
    // arrange
    const info = resolved({
      mcp: [lacking, { name: "plugin:app:live", unsupportedFeature: "ws" }],
    });

    // act
    const lines = facts(info);

    // assert
    assert.deepStrictEqual(lines, [
      "MCP servers · supported",
      "⊖ MCP server: live · unsupported \u2014 ws",
      "Runtime: MCP server: api · variables not set: API_TOKEN",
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

  test("the install form names what is missing, but no loaded companion, reason or dependency", () => {
    // arrange
    const info = resolved(
      { skills: ["app-skill"], mcp: [lacking] },
      {
        status: "available",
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
      "MCP servers · supported",
      "A note.",
      "{requires pi-dynamic-workflows} Runtime requirement; installation can proceed.",
      "{requires pi-subagents} Runtime requirement; installation can proceed.",
      "Runtime: MCP server: api · variables not set: API_TOKEN",
      "Runs.",
    ]);
  });

  for (const { title, components, detail, expected } of [
    {
      title: "each hook and server, with their reasons below the rest",
      components: {
        hooks: [{ event: "PreToolUse", matcher: "Bash" }, lenient("ConfigChange", false)],
        mcp: [{ name: "plugin:app:live", unsupportedFeature: "ws" }],
        skills: ["app-skill"],
      },
      detail: { reasons: ["unsupported hooks", "unsupported mcp", "lsp"], notes: ["A note."] },
      expected: [
        "⊖ Hook: ConfigChange · unsupported",
        "⊖ MCP server: live · unsupported \u2014 ws",
        "Skills · supported",
        "Hooks · supported",
        { inspection: "⊘ unsupported hooks" },
        { inspection: "⊘ unsupported mcp" },
        { inspection: "⊘ lsp" },
        "A note.",
      ],
    },
    {
      title: "an option without a value",
      components: { mcp: [{ name: "plugin:app:web" }], skills: ["app-skill"] },
      detail: {
        reasons: ["options not set"],
        notes: ["A note.", 'required option "TOKEN" has no default'],
      },
      expected: [
        'required option "TOKEN" has no default',
        "Skills · supported",
        "MCP servers · supported",
        "A note.",
      ],
    },
    {
      title: "the reason of a part that no row names",
      components: { skills: ["app-skill"] },
      detail: { reasons: ["unsupported component"] },
      expected: [{ inspection: "⊘ unsupported component" }, "Skills · supported"],
    },
  ] as const) {
    test("PBL-03: the install form starts with " + title, () => {
      // arrange
      const info = resolved(components, { ...detail, requires: companions });

      // act
      const lines = infoRows({ plugin: plugin(), info }, "install");

      // assert
      assert.deepStrictEqual(lines, [
        "⊖ app@tools",
        "Status: partially available · Version: 1.0.0",
        ...expected,
        "{requires pi-dynamic-workflows} Runtime requirement; installation can proceed.",
        "{requires pi-subagents} Runtime requirement; installation can proceed.",
        "No description provided.",
      ]);
    });
  }

  test("PBL-03: a hostile name stays on one line of the install form", () => {
    // arrange
    const info = resolved(
      {
        hooks: [lenient(hostile, false)],
        mcp: [{ name: "plugin:app:" + hostile, unsupportedFeature: hostile }],
      },
      { notes: [`required option "${hostile}" has no default`] },
    );

    // act
    const lines = infoRows({ plugin: plugin(), info }, "install");

    // assert
    assert.deepStrictEqual(lines.slice(2, 5), [
      "⊖ Hook: " + harmless + " · unsupported",
      "⊖ MCP server: " + harmless + " · unsupported \u2014 " + harmless,
      'required option "' + harmless + '" has no default',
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

  const known = { kind: "known", pruned: [], needers: [] } as const;
  for (const { title, dependents, lines } of [
    { title: "nobody", dependents: { ...known, plugins: [] }, lines: [] },
    {
      title: "two plugins, one of them off",
      dependents: {
        ...known,
        plugins: [
          { key: "old@tools", enabled: false },
          { key: "top@tools", enabled: true },
        ],
      },
      lines: ["Required by: old@tools (disabled), top@tools"],
    },
    {
      title: "a name with control characters",
      dependents: { ...known, plugins: [{ key: hostile, enabled: true }] },
      lines: ["Required by: " + harmless],
    },
    {
      title: "nobody knows who",
      dependents: { kind: "unknown" },
      lines: ["Required by: unknown."],
    },
    {
      title: "one that cannot be read",
      dependents: { kind: "unknown", declarer: hostile },
      lines: ["Required by: unknown. The dependencies of " + harmless + " cannot be read."],
    },
  ] as const) {
    test("PBL-06: says who needs an installed plugin, for " + title, () => {
      // arrange
      const entry = plugin({ installed: true, status: "installed" });
      const info = resolved({}, { status: "installed", dependencies: ["core@tools"] });

      // act
      const rows = infoRows({ plugin: entry, info, dependents }, "info").slice(4);

      // assert
      assert.deepStrictEqual(rows, ["Dependencies: core@tools", ...lines]);
    });
  }

  test("T-02-21: names of a server and its variables stay harmless text on one line", () => {
    // arrange
    const info = resolved({
      mcp: [
        {
          name: "plugin:app:" + hostile,
          unsetVariables: [hostile, "API_TOKEN"],
          withheldVariables: [hostile],
        },
      ],
    });

    // act
    const lines = facts(info);

    // assert
    assert.deepStrictEqual(lines, [
      "MCP servers · supported",
      "Runtime: MCP server: " + harmless + " · variables not set: " + harmless + ", API_TOKEN",
      "Runtime: MCP server: " + harmless + " · credentials it never gets: " + harmless,
    ]);
  });
});

describe("infoRows with the offer of an update", () => {
  const line = "Update available: 1.0.0 → 2.0.0";
  const partial = resolved(
    {
      skills: ["one"],
      hooks: [lenient("ConfigChange", false), lenient("PreToolUse", false, "Edit")],
      mcp: [{ name: "plugin:app:live", unsupportedFeature: "ws" }],
    },
    { version: "2.0.0", reasons: ["unsupported hooks", "unsupported mcp", "lsp"] },
  );
  const omitted = [
    "⊖ Hook: ConfigChange · unsupported",
    "⊖ Hook: PreToolUse(Edit) · unsupported",
    "⊖ MCP server: live · unsupported \u2014 ws",
    { inspection: "⊘ lsp" },
  ];
  const introduced =
    "The current installation is supported. Updating introduces unsupported content:";
  const supported = resolved({ skills: ["one"] }, { status: "available", version: "2.0.0" });
  for (const { title, status, offer, expected } of [
    {
      title: "each part that an update would leave out, and what it installs",
      status: "partially-upgradable",
      offer: partial,
      expected: [line, introduced, ...omitted, "Skills · supported"],
    },
    {
      title: "what the offer leaves out too, for a plugin without some of its parts",
      status: "partially-installed",
      offer: partial,
      expected: [line, "The offered version leaves out:", ...omitted],
    },
    {
      title: "what the offer leaves out, and nothing about an installation that is disabled",
      status: "disabled",
      offer: partial,
      expected: [line, "The offered version leaves out:", ...omitted],
    },
    {
      title: "the claim about the installation for a plugin that the list shows as current",
      status: "installed",
      offer: partial,
      expected: [line, introduced, ...omitted, "Skills · supported"],
    },
    {
      title: "only the note of an option that a newer version leaves without a value",
      status: "partially-upgradable",
      offer: resolved(
        {},
        {
          version: "2.0.0",
          reasons: ["options not set"],
          notes: ['required option "key" is not set'],
        },
      ),
      expected: [line, 'required option "key" is not set'],
    },
    {
      title: "only the note of an option for a plugin without some of its parts",
      status: "partially-installed",
      offer: resolved(
        {},
        {
          version: "2.0.0",
          reasons: ["options not set"],
          notes: ['required option "key" is not set', "some advice"],
        },
      ),
      expected: [line, 'required option "key" is not set'],
    },
    {
      title: "an option without a note by its reason",
      status: "partially-upgradable",
      offer: resolved({}, { version: "2.0.0", reasons: ["options not set"] }),
      expected: [line, { inspection: "⊘ options not set" }],
    },
    {
      title: "an option without a value apart from the parts that stay out",
      status: "partially-upgradable",
      offer: resolved(
        {},
        {
          version: "2.0.0",
          reasons: ["options not set", "lsp"],
          notes: ['required option "key" is not set'],
        },
      ),
      expected: [line, 'required option "key" is not set', introduced, { inspection: "⊘ lsp" }],
    },
    {
      title: "an omission without a name by its reason",
      status: "partially-installed",
      offer: resolved({}, { version: "2.0.0", reasons: ["unsupported hooks"] }),
      expected: [line, "The offered version leaves out:", { inspection: "⊘ unsupported hooks" }],
    },
    {
      title: "only the versions of an offer that Pi supports",
      status: "upgradable",
      offer: supported,
      expected: [line],
    },
    {
      title: "what the installed version leaves out now, and nothing about an update",
      status: "installed",
      offer: { ...partial, version: "1.0.0" },
      expected: ["The offered version leaves out:", ...omitted],
    },
    {
      title: "what an offer leaves out whose version is only a hash",
      status: "partially-upgradable",
      offer: { ...partial, version: "hash-2ea95f85703d" },
      expected: [introduced, ...omitted, "Skills · supported"],
    },
    {
      title: "what an offer without a version leaves out",
      status: "partially-upgradable",
      offer: resolved({}, { reasons: ["lsp"] }),
      expected: [introduced, { inspection: "⊘ lsp" }],
    },
    {
      title: "what the same version leaves out now",
      status: "partially-installed",
      offer: { ...partial, version: "1.0.0" },
      expected: ["The offered version leaves out:", ...omitted],
    },
    {
      title: "nothing of an offer without a version",
      status: "upgradable",
      offer: unresolved(),
      expected: [],
    },
    {
      title: "nothing of an offer that nobody can install",
      status: "installed",
      offer: { ...partial, version: "1.0.0", status: "unavailable" },
      expected: [],
    },
  ] as const) {
    test("PBL-07: Info says " + title, () => {
      // arrange
      const info = resolved({}, { status: "installed", version: "1.0.0" });
      const subject = plugin({ status, installed: true });

      // act
      const rows = infoRows({ plugin: subject, info, offer }, "info");

      // assert
      assert.deepStrictEqual(rows.slice(4), expected);
    });
  }

  // The record of an installed plugin has the reasons and the servers, but no name of a hook.
  const recorded = resolved(
    { skills: ["one"], mcp: [{ name: "plugin:app:live", unsupportedFeature: "ws" }] },
    {
      status: "partially-installed",
      version: "1.0.0",
      reasons: ["unsupported hooks", "unsupported mcp", "lsp"],
    },
  );
  for (const { title, reasons, added } of [
    {
      title: "adds only the names that the installation lacks",
      reasons: ["unsupported hooks", "unsupported mcp", "lsp"],
      added: ["The offered version leaves out:", ...omitted.slice(0, 2)],
    },
    {
      title: "adds also a reason that the installation lacks",
      reasons: ["unsupported hooks", "unsupported mcp"],
      added: ["The offered version leaves out:", ...omitted.slice(0, 2), ...omitted.slice(3)],
    },
  ] as const) {
    test("PBL-07: an up-to-date offer " + title, () => {
      // arrange
      const subject = plugin({ status: "partially-installed", installed: true });
      const detail = { plugin: subject, info: { ...recorded, reasons } };

      // act
      const rows = infoRows({ ...detail, offer: { ...partial, version: "1.0.0" } }, "info");

      // assert
      assert.deepStrictEqual(rows, [...infoRows(detail, "info"), ...added]);
      assert.ok(omitted.every((row) => rows.some((shown) => isDeepStrictEqual(shown, row))));
    });
  }

  test("PBL-07: an up-to-date offer without anything new adds nothing", () => {
    // arrange
    const servers = resolved(
      { mcp: [{ name: "plugin:app:live", unsupportedFeature: "ws" }] },
      { version: "1.0.0", reasons: ["unsupported mcp", "lsp"] },
    );
    const info = { ...servers, status: "partially-installed" } as const;
    const subject = plugin({ status: "partially-installed", installed: true });
    const detail = { plugin: subject, info };

    // act
    const rows = infoRows({ ...detail, offer: servers }, "info");

    // assert
    assert.deepStrictEqual(rows, infoRows(detail, "info"));
  });

  test("PBL-07: a description with the words of an omission hides no omission", () => {
    // arrange
    const description = "⊖ MCP server: live · unsupported \u2014 ws";
    const subject = plugin({ status: "installed", installed: true });
    const detail = { plugin: subject, info: resolved({}, { version: "1.0.0", description }) };

    // act
    const rows = infoRows({ ...detail, offer: { ...partial, version: "1.0.0" } }, "info");

    // assert
    assert.ok(omitted.includes(description));
    assert.deepStrictEqual(rows.slice(-omitted.length), omitted);
  });

  test("PBL-07: an update gives a plugin without any version its offered one", () => {
    // arrange
    const info = resolved({}, { status: "installed", version: "hash-2ea95f85703d" });
    const subject = plugin({ status: "upgradable", installed: true });

    // act
    const rows = infoRows({ plugin: subject, info, offer: supported }, "info");

    // assert
    assert.equal(rows.at(-1), "Offered: 2.0.0. The installed plugin has no version.");
  });
});

describe("componentSummary", () => {
  const left = {
    hooks: [lenient("ConfigChange", false)],
    mcp: [{ name: "plugin:app:live", unsupportedFeature: "ws" }],
  };
  for (const { title, components, expected } of [
    {
      title: "a plugin in part",
      components: { ...left, skills: ["app-skill"] },
      expected: "Components: Skills · unsupported: Hook: ConfigChange, MCP server: live",
    },
    {
      title: "several kinds, the skills first,",
      components: { ...left, agents: ["helper"], skills: ["app-skill"] },
      expected: "Components: Skills, Agents · unsupported: Hook: ConfigChange, MCP server: live",
    },
    {
      title: "a plugin without unsupported parts",
      components: { skills: ["app-skill"] },
      expected: "Components: Skills",
    },
    {
      title: "nothing that Pi runs",
      components: left,
      expected: "Unsupported components: Hook: ConfigChange, MCP server: live",
    },
    { title: "no component", components: {}, expected: "" },
  ]) {
    test("PBC-04: the page of a plugin sums up " + title, () => {
      // arrange
      const info = resolved(components);

      // act
      const summary = componentSummary(info);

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
    {
      status: "partially-available",
      reasons: ["lsp"],
      note: "Install shows what Partial will omit.",
    },
    {
      status: "partially-upgradable",
      reasons: undefined,
      note: "Update introduces unsupported content; see Info.",
    },
    { status: "installed", reasons: undefined, note: "" },
    {
      status: "partially-installed",
      reasons: ["options not set"],
      note: "Some options are not set; see Info.",
    },
    {
      status: "partially-installed",
      reasons: ["options not set", "unsupported mcp"],
      note: "Installed without its unsupported content; see Info.",
    },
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

  for (const { reasons, note } of [
    { reasons: ["options not set"], note: "The update has options that are not set; see Info." },
    { reasons: ["lsp"], note: "Update introduces unsupported content; see Info." },
  ] as const) {
    test("an update whose offer has " + String(reasons) + " says " + note, () => {
      // arrange
      const offer = resolved({}, { reasons });
      const info = resolved({}, { status: "installed" });

      // act
      const actual = pageNote({ plugin: plugin({ status: "partially-upgradable" }), info, offer });

      // assert
      assert.equal(actual, note);
    });
  }
});
