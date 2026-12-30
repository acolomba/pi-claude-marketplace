import assert from "node:assert/strict";
import test from "node:test";

import { buildClaudeImportPlan } from "../../../extensions/pi-claude-marketplace/orchestrators/import/marketplaces.ts";

test("buildClaudeImportPlan builds a complete mixed user plan with ordered diagnostics", () => {
  // arrange
  const inputs = [
    {
      scope: "user" as const,
      settings: {
        enabledPlugins: {
          malformed: true,
          "not-boolean@private": "true",
          "disabled@private": false,
          "official@claude-plugins-official": true,
          "unmapped@missing": true,
        },
        extraKnownMarketplaces: {},
      },
    },
  ];

  // act
  const plan = buildClaudeImportPlan(inputs);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "user",
        pluginsTurnedOff: ["disabled@private"],
        marketplacesToEnsure: [
          {
            scope: "user",
            marketplace: "claude-plugins-official",
            source: "anthropics/claude-plugins-official",
            sourceIsFallback: true,
          },
        ],
        pluginsToInstall: [
          {
            scope: "user",
            ref: {
              marketplace: "claude-plugins-official",
              plugin: "official",
              raw: "official@claude-plugins-official",
            },
          },
        ],
        skippedPlugins: [
          {
            scope: "user",
            ref: {
              marketplace: "missing",
              plugin: "unmapped",
              raw: "unmapped@missing",
            },
            reason: "unmappable-marketplace-source",
          },
        ],
        diagnostics: [
          {
            code: "malformed-plugin-ref",
            message:
              'Skipping malformed enabled plugin ref "malformed": Expected exactly one @ separator in plugin@marketplace ref. Expected plugin@marketplace.',
            ref: "malformed",
            scope: "user",
            severity: "warning",
          },
          {
            code: "non-boolean-enabled-plugin",
            message:
              'Skipping enabled plugin ref "not-boolean@private" because its value is not boolean true or false.',
            ref: "not-boolean@private",
            scope: "user",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "missing",
            message:
              'Skipping Claude marketplace "missing" because its source is missing, invalid, or unsupported.',
            scope: "user",
            severity: "warning",
          },
        ],
      },
    ],
    diagnostics: [
      {
        code: "malformed-plugin-ref",
        message:
          'Skipping malformed enabled plugin ref "malformed": Expected exactly one @ separator in plugin@marketplace ref. Expected plugin@marketplace.',
        ref: "malformed",
        scope: "user",
        severity: "warning",
      },
      {
        code: "non-boolean-enabled-plugin",
        message:
          'Skipping enabled plugin ref "not-boolean@private" because its value is not boolean true or false.',
        ref: "not-boolean@private",
        scope: "user",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "missing",
        message:
          'Skipping Claude marketplace "missing" because its source is missing, invalid, or unsupported.',
        scope: "user",
        severity: "warning",
      },
    ],
  });
});

test("buildClaudeImportPlan keeps every plugin while ensuring a shared marketplace once", () => {
  // arrange
  const inputs = [
    {
      scope: "project" as const,
      settings: {
        enabledPlugins: {
          "alpha@private": true,
          "omega@private": true,
        },
        extraKnownMarketplaces: {
          private: { directory: "../private-marketplace" },
        },
      },
    },
  ];

  // act
  const plan = buildClaudeImportPlan(inputs);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "project",
        marketplacesToEnsure: [
          {
            scope: "project",
            marketplace: "private",
            source: "../private-marketplace",
          },
        ],
        pluginsToInstall: [
          {
            scope: "project",
            ref: {
              marketplace: "private",
              plugin: "alpha",
              raw: "alpha@private",
            },
          },
          {
            scope: "project",
            ref: {
              marketplace: "private",
              plugin: "omega",
              raw: "omega@private",
            },
          },
        ],
        skippedPlugins: [],
        diagnostics: [],
      },
    ],
    diagnostics: [],
  });
});

test("buildClaudeImportPlan preserves user and project scope input order", () => {
  // arrange
  const inputs = [
    {
      scope: "user" as const,
      settings: {
        enabledPlugins: { "shared@claude-plugins-official": true },
        extraKnownMarketplaces: {},
      },
    },
    {
      scope: "project" as const,
      settings: {
        enabledPlugins: { "shared@claude-plugins-official": true },
        extraKnownMarketplaces: {},
      },
    },
  ];

  // act
  const plan = buildClaudeImportPlan(inputs);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "user",
        marketplacesToEnsure: [
          {
            scope: "user",
            marketplace: "claude-plugins-official",
            source: "anthropics/claude-plugins-official",
            sourceIsFallback: true,
          },
        ],
        pluginsToInstall: [
          {
            scope: "user",
            ref: {
              marketplace: "claude-plugins-official",
              plugin: "shared",
              raw: "shared@claude-plugins-official",
            },
          },
        ],
        skippedPlugins: [],
        diagnostics: [],
      },
      {
        scope: "project",
        marketplacesToEnsure: [
          {
            scope: "project",
            marketplace: "claude-plugins-official",
            source: "anthropics/claude-plugins-official",
            sourceIsFallback: true,
          },
        ],
        pluginsToInstall: [
          {
            scope: "project",
            ref: {
              marketplace: "claude-plugins-official",
              plugin: "shared",
              raw: "shared@claude-plugins-official",
            },
          },
        ],
        skippedPlugins: [],
        diagnostics: [],
      },
    ],
    diagnostics: [],
  });
});

test("buildClaudeImportPlan returns a complete empty plan for no selected scopes", () => {
  // arrange
  const inputs: [] = [];

  // act
  const plan = buildClaudeImportPlan(inputs);

  // assert
  assert.deepStrictEqual(plan, { scopes: [], diagnostics: [] });
});

test("buildClaudeImportPlan diagnoses malformed nested marketplace payloads", () => {
  // arrange
  const extraKnownMarketplaces = {
    "bad-url": { source: { source: "url", url: 123 } },
    "bad-github": { source: { source: "github", repo: null } },
    "bad-directory": { source: { source: "directory", path: false } },
    file: { source: { source: "file", url: "https://example.test/marketplace.json" } },
    unknown: { source: { source: "npm", package: "marketplace" } },
  };

  // act
  const plan = buildClaudeImportPlan([
    {
      scope: "user",
      settings: {
        enabledPlugins: {
          "alpha@bad-url": true,
          "beta@bad-github": true,
          "gamma@bad-directory": true,
          "delta@file": true,
          "epsilon@unknown": true,
        },
        extraKnownMarketplaces,
      },
    },
  ]);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "user",
        marketplacesToEnsure: [],
        diagnostics: [
          {
            code: "unmappable-marketplace-source",
            marketplace: "bad-url",
            message:
              'Skipping Claude marketplace "bad-url" because its source is missing, invalid, or unsupported.',
            scope: "user",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "bad-github",
            message:
              'Skipping Claude marketplace "bad-github" because its source is missing, invalid, or unsupported.',
            scope: "user",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "bad-directory",
            message:
              'Skipping Claude marketplace "bad-directory" because its source is missing, invalid, or unsupported.',
            scope: "user",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "file",
            message:
              'Skipping Claude marketplace "file" because its source is missing, invalid, or unsupported.',
            scope: "user",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "unknown",
            message:
              'Skipping Claude marketplace "unknown" because its source is missing, invalid, or unsupported.',
            scope: "user",
            severity: "warning",
          },
        ],
        pluginsToInstall: [],
        skippedPlugins: [
          {
            scope: "user",
            ref: { marketplace: "bad-url", plugin: "alpha", raw: "alpha@bad-url" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "user",
            ref: { marketplace: "bad-github", plugin: "beta", raw: "beta@bad-github" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "user",
            ref: { marketplace: "bad-directory", plugin: "gamma", raw: "gamma@bad-directory" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "user",
            ref: { marketplace: "file", plugin: "delta", raw: "delta@file" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "user",
            ref: { marketplace: "unknown", plugin: "epsilon", raw: "epsilon@unknown" },
            reason: "unmappable-marketplace-source",
          },
        ],
      },
    ],
    diagnostics: [
      {
        code: "unmappable-marketplace-source",
        marketplace: "bad-url",
        message:
          'Skipping Claude marketplace "bad-url" because its source is missing, invalid, or unsupported.',
        scope: "user",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "bad-github",
        message:
          'Skipping Claude marketplace "bad-github" because its source is missing, invalid, or unsupported.',
        scope: "user",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "bad-directory",
        message:
          'Skipping Claude marketplace "bad-directory" because its source is missing, invalid, or unsupported.',
        scope: "user",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "file",
        message:
          'Skipping Claude marketplace "file" because its source is missing, invalid, or unsupported.',
        scope: "user",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "unknown",
        message:
          'Skipping Claude marketplace "unknown" because its source is missing, invalid, or unsupported.',
        scope: "user",
        severity: "warning",
      },
    ],
  });
});

test("buildClaudeImportPlan diagnoses nonobject and unsupported flat entries", () => {
  // arrange
  const extraKnownMarketplaces = {
    array: [],
    null: null,
    string: "owner/repo",
    "flat-url": { url: "https://example.test/marketplace.json" },
    "bad-github": { github: [] },
    "bad-source": { source: "owner/repo" },
  };

  // act
  const plan = buildClaudeImportPlan([
    {
      scope: "project",
      settings: {
        enabledPlugins: {
          "alpha@array": true,
          "beta@null": true,
          "gamma@string": true,
          "delta@flat-url": true,
          "epsilon@bad-github": true,
          "zeta@bad-source": true,
          "eta@missing": true,
        },
        extraKnownMarketplaces,
      },
    },
  ]);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "project",
        marketplacesToEnsure: [],
        diagnostics: [
          {
            code: "unmappable-marketplace-source",
            marketplace: "array",
            message:
              'Skipping Claude marketplace "array" because its source is missing, invalid, or unsupported.',
            scope: "project",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "null",
            message:
              'Skipping Claude marketplace "null" because its source is missing, invalid, or unsupported.',
            scope: "project",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "string",
            message:
              'Skipping Claude marketplace "string" because its source is missing, invalid, or unsupported.',
            scope: "project",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "flat-url",
            message:
              'Skipping Claude marketplace "flat-url" because its source is missing, invalid, or unsupported.',
            scope: "project",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "bad-github",
            message:
              'Skipping Claude marketplace "bad-github" because its source is missing, invalid, or unsupported.',
            scope: "project",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "bad-source",
            message:
              'Skipping Claude marketplace "bad-source" because its source is missing, invalid, or unsupported.',
            scope: "project",
            severity: "warning",
          },
          {
            code: "unmappable-marketplace-source",
            marketplace: "missing",
            message:
              'Skipping Claude marketplace "missing" because its source is missing, invalid, or unsupported.',
            scope: "project",
            severity: "warning",
          },
        ],
        pluginsToInstall: [],
        skippedPlugins: [
          {
            scope: "project",
            ref: { marketplace: "array", plugin: "alpha", raw: "alpha@array" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "project",
            ref: { marketplace: "null", plugin: "beta", raw: "beta@null" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "project",
            ref: { marketplace: "string", plugin: "gamma", raw: "gamma@string" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "project",
            ref: { marketplace: "flat-url", plugin: "delta", raw: "delta@flat-url" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "project",
            ref: { marketplace: "bad-github", plugin: "epsilon", raw: "epsilon@bad-github" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "project",
            ref: { marketplace: "bad-source", plugin: "zeta", raw: "zeta@bad-source" },
            reason: "unmappable-marketplace-source",
          },
          {
            scope: "project",
            ref: { marketplace: "missing", plugin: "eta", raw: "eta@missing" },
            reason: "unmappable-marketplace-source",
          },
        ],
      },
    ],
    diagnostics: [
      {
        code: "unmappable-marketplace-source",
        marketplace: "array",
        message:
          'Skipping Claude marketplace "array" because its source is missing, invalid, or unsupported.',
        scope: "project",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "null",
        message:
          'Skipping Claude marketplace "null" because its source is missing, invalid, or unsupported.',
        scope: "project",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "string",
        message:
          'Skipping Claude marketplace "string" because its source is missing, invalid, or unsupported.',
        scope: "project",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "flat-url",
        message:
          'Skipping Claude marketplace "flat-url" because its source is missing, invalid, or unsupported.',
        scope: "project",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "bad-github",
        message:
          'Skipping Claude marketplace "bad-github" because its source is missing, invalid, or unsupported.',
        scope: "project",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "bad-source",
        message:
          'Skipping Claude marketplace "bad-source" because its source is missing, invalid, or unsupported.',
        scope: "project",
        severity: "warning",
      },
      {
        code: "unmappable-marketplace-source",
        marketplace: "missing",
        message:
          'Skipping Claude marketplace "missing" because its source is missing, invalid, or unsupported.',
        scope: "project",
        severity: "warning",
      },
    ],
  });
});

test("buildClaudeImportPlan maps flat directory and GitHub entries in ref order", () => {
  // arrange
  const extraKnownMarketplaces = {
    private: {
      directory: "../fixtures/private-marketplace",
      github: { repo: "ignored/by-directory-precedence" },
    },
    team: { github: { repo: "owner/repo" } },
  };

  // act
  const plan = buildClaudeImportPlan([
    {
      scope: "project",
      settings: {
        enabledPlugins: { "alpha@private": true, "beta@team": true },
        extraKnownMarketplaces,
      },
    },
  ]);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "project",
        marketplacesToEnsure: [
          {
            scope: "project",
            marketplace: "private",
            source: "../fixtures/private-marketplace",
          },
          { scope: "project", marketplace: "team", source: "owner/repo" },
        ],
        diagnostics: [],
        pluginsToInstall: [
          {
            scope: "project",
            ref: { marketplace: "private", plugin: "alpha", raw: "alpha@private" },
          },
          { scope: "project", ref: { marketplace: "team", plugin: "beta", raw: "beta@team" } },
        ],
        skippedPlugins: [],
      },
    ],
    diagnostics: [],
  });
});

test("buildClaudeImportPlan maps every nested source shape and optional ref", () => {
  // arrange
  const extraKnownMarketplaces = {
    url: { source: { source: "url", url: "https://gitlab.com/acme/marketplace.git" } },
    "url-ref": {
      source: {
        source: "url",
        url: "https://gitlab.com/acme/marketplace.git",
        ref: "main",
      },
    },
    github: { source: { source: "github", repo: "acme/marketplace" } },
    "github-ref": {
      source: { source: "github", repo: "acme/marketplace", ref: "v2.0" },
    },
    directory: { source: { source: "directory", path: "/opt/acme/marketplace" } },
    git: { source: { source: "git", url: "ssh://git@h.example/acme/marketplace.git" } },
    "git-ref": {
      source: { source: "git", url: "ssh://git@h.example/acme/marketplace.git", ref: "v1" },
    },
  };

  // act
  const plan = buildClaudeImportPlan([
    {
      scope: "user",
      settings: {
        enabledPlugins: {
          "alpha@url": true,
          "beta@url-ref": true,
          "gamma@github": true,
          "delta@github-ref": true,
          "epsilon@directory": true,
          "zeta@git": true,
          "eta@git-ref": true,
        },
        extraKnownMarketplaces,
      },
    },
  ]);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "user",
        marketplacesToEnsure: [
          {
            scope: "user",
            marketplace: "url",
            source: "https://gitlab.com/acme/marketplace.git",
          },
          {
            scope: "user",
            marketplace: "url-ref",
            source: "https://gitlab.com/acme/marketplace.git#main",
          },
          { scope: "user", marketplace: "github", source: "acme/marketplace" },
          {
            scope: "user",
            marketplace: "github-ref",
            source: "acme/marketplace@v2.0",
          },
          {
            scope: "user",
            marketplace: "directory",
            source: "/opt/acme/marketplace",
          },
          {
            scope: "user",
            marketplace: "git",
            source: "ssh://git@h.example/acme/marketplace.git",
          },
          {
            scope: "user",
            marketplace: "git-ref",
            source: "ssh://git@h.example/acme/marketplace.git#v1",
          },
        ],
        diagnostics: [],
        pluginsToInstall: [
          { scope: "user", ref: { marketplace: "url", plugin: "alpha", raw: "alpha@url" } },
          {
            scope: "user",
            ref: { marketplace: "url-ref", plugin: "beta", raw: "beta@url-ref" },
          },
          {
            scope: "user",
            ref: { marketplace: "github", plugin: "gamma", raw: "gamma@github" },
          },
          {
            scope: "user",
            ref: { marketplace: "github-ref", plugin: "delta", raw: "delta@github-ref" },
          },
          {
            scope: "user",
            ref: { marketplace: "directory", plugin: "epsilon", raw: "epsilon@directory" },
          },
          { scope: "user", ref: { marketplace: "git", plugin: "zeta", raw: "zeta@git" } },
          {
            scope: "user",
            ref: { marketplace: "git-ref", plugin: "eta", raw: "eta@git-ref" },
          },
        ],
        skippedPlugins: [],
      },
    ],
    diagnostics: [],
  });
});

test("buildClaudeImportPlan maps the official source and skips its duplicate", () => {
  // arrange

  // act
  const plan = buildClaudeImportPlan([
    {
      scope: "user",
      settings: {
        enabledPlugins: {
          "alpha@claude-plugins-official": true,
          "omega@claude-plugins-official": true,
        },
        extraKnownMarketplaces: {},
      },
    },
  ]);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "user",
        marketplacesToEnsure: [
          {
            scope: "user",
            marketplace: "claude-plugins-official",
            source: "anthropics/claude-plugins-official",
            sourceIsFallback: true,
          },
        ],
        diagnostics: [],
        pluginsToInstall: [
          {
            scope: "user",
            ref: {
              marketplace: "claude-plugins-official",
              plugin: "alpha",
              raw: "alpha@claude-plugins-official",
            },
          },
          {
            scope: "user",
            ref: {
              marketplace: "claude-plugins-official",
              plugin: "omega",
              raw: "omega@claude-plugins-official",
            },
          },
        ],
        skippedPlugins: [],
      },
    ],
    diagnostics: [],
  });
});

test("MIM-02 / D-PL6-01: plans the referenced marketplaces first, then every other extra entry in settings order", () => {
  // arrange
  const extraKnownMarketplaces = {
    beta: { directory: "../beta" },
    alpha: { github: { repo: "acme/alpha" } },
    gamma: { source: { source: "directory", path: "/opt/gamma" } },
  };

  // act
  const plan = buildClaudeImportPlan([
    {
      scope: "user",
      settings: {
        enabledPlugins: { "tool@gamma": true },
        extraKnownMarketplaces,
      },
    },
  ]);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "user",
        marketplacesToEnsure: [
          { scope: "user", marketplace: "gamma", source: "/opt/gamma" },
          { scope: "user", marketplace: "beta", source: "../beta" },
          { scope: "user", marketplace: "alpha", source: "acme/alpha" },
        ],
        pluginsToInstall: [
          { scope: "user", ref: { marketplace: "gamma", plugin: "tool", raw: "tool@gamma" } },
        ],
        skippedPlugins: [],
        diagnostics: [],
      },
    ],
    diagnostics: [],
  });
});

test("MIM-02 / D-PL6-01: diagnoses an extra entry no enabled plugin names when it has no supported source", () => {
  // arrange
  const diagnostic = {
    code: "unmappable-marketplace-source",
    marketplace: "remote",
    message:
      'Skipping Claude marketplace "remote" because its source is missing, invalid, or unsupported.',
    scope: "project",
    severity: "warning",
  } as const;

  // act
  const plan = buildClaudeImportPlan([
    {
      scope: "project",
      settings: {
        enabledPlugins: {},
        extraKnownMarketplaces: {
          remote: { source: { source: "file", url: "https://example.test/marketplace.json" } },
        },
      },
    },
  ]);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "project",
        marketplacesToEnsure: [],
        pluginsToInstall: [],
        skippedPlugins: [],
        diagnostics: [diagnostic],
      },
    ],
    diagnostics: [diagnostic],
  });
});

test("D-PL6-08: plans no official marketplace that only an extra entry names", () => {
  // arrange
  const extraKnownMarketplaces = {
    "claude-plugins-official": { github: { repo: "someone/else" } },
    team: { github: { repo: "acme/team" } },
  };

  // act
  const plan = buildClaudeImportPlan([
    {
      scope: "user",
      settings: { enabledPlugins: {}, extraKnownMarketplaces: extraKnownMarketplaces },
    },
  ]);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "user",
        marketplacesToEnsure: [{ scope: "user", marketplace: "team", source: "acme/team" }],
        pluginsToInstall: [],
        skippedPlugins: [],
        diagnostics: [],
      },
    ],
    diagnostics: [],
  });
});

test("D-PL6-08: plans the official source for an official marketplace an enabled plugin names", () => {
  // arrange
  const extraKnownMarketplaces = {
    "claude-plugins-official": { github: { repo: "someone/else" } },
  };

  // act
  const plan = buildClaudeImportPlan([
    {
      scope: "user",
      settings: {
        enabledPlugins: { "alpha@claude-plugins-official": true },
        extraKnownMarketplaces,
      },
    },
  ]);

  // assert
  assert.deepStrictEqual(plan, {
    scopes: [
      {
        scope: "user",
        marketplacesToEnsure: [
          {
            scope: "user",
            marketplace: "claude-plugins-official",
            source: "anthropics/claude-plugins-official",
            sourceIsFallback: true,
          },
        ],
        pluginsToInstall: [
          {
            scope: "user",
            ref: {
              marketplace: "claude-plugins-official",
              plugin: "alpha",
              raw: "alpha@claude-plugins-official",
            },
          },
        ],
        skippedPlugins: [],
        diagnostics: [],
      },
    ],
    diagnostics: [],
  });
});

test("IMP-05: marks only the official marketplace an enabled plugin names as the fallback source", () => {
  // arrange
  const inputs = [
    {
      scope: "user" as const,
      settings: {
        enabledPlugins: { "official@claude-plugins-official": true, "tool@team": true },
        extraKnownMarketplaces: {
          team: { source: { source: "github", repo: "acme/team" } },
          extra: { source: { source: "directory", path: "./extra" } },
        },
      },
    },
  ];

  // act
  const plan = buildClaudeImportPlan(inputs);

  // assert
  assert.deepStrictEqual(plan.scopes[0]?.marketplacesToEnsure, [
    {
      scope: "user",
      marketplace: "claude-plugins-official",
      source: "anthropics/claude-plugins-official",
      sourceIsFallback: true,
    },
    { scope: "user", marketplace: "team", source: "acme/team" },
    { scope: "user", marketplace: "extra", source: "./extra" },
  ]);
});

test("keeps the catalog and checkout fields of each source kind", () => {
  // arrange
  const checkout = { path: "catalog/team.json", sparsePaths: ["catalog", "plugins/team"] };
  const headers = { Authorization: "Bearer example" };
  const settings = {
    name: "tools",
    owner: { name: "Acme" },
    plugins: [{ name: "demo", source: { source: "github", repo: "acme/demo" } }],
  };
  const extraKnownMarketplaces = {
    hub: { source: { source: "github", repo: "acme/hub", ref: "stable", ...checkout, headers } },
    repo: { source: { source: "git", url: "https://example.org/repo.git", ...checkout } },
    hosted: {
      source: {
        source: "url",
        url: "https://example.org/catalog.json",
        headers,
        headersHelper: "get-headers",
        useStoredHeaders: true,
        ...checkout,
      },
    },
    tools: { source: { source: "settings", ...settings } },
    other: { source: { source: "settings", name: "other", plugins: [] } },
    file: { source: { source: "file", path: "/opt/market.json" } },
    relative: { source: { source: "file", path: "team/catalog.json" } },
  };

  // act
  const plan = buildClaudeImportPlan([
    { scope: "user", settings: { enabledPlugins: {}, extraKnownMarketplaces } },
  ]);

  // assert
  assert.deepStrictEqual(plan.scopes[0]?.marketplacesToEnsure, [
    { scope: "user", marketplace: "hub", source: "acme/hub@stable", options: checkout },
    {
      scope: "user",
      marketplace: "repo",
      source: "https://example.org/repo.git",
      options: checkout,
    },
    {
      scope: "user",
      marketplace: "hosted",
      source: "https://example.org/catalog.json",
      options: { headers, headersHelper: "get-headers" },
    },
    {
      scope: "user",
      marketplace: "tools",
      source: "https://settings.invalid/tools.json",
      options: { settings },
    },
    {
      scope: "user",
      marketplace: "other",
      source: "https://settings.invalid/other.json",
      options: { settings: { name: "other", plugins: [] } },
    },
    { scope: "user", marketplace: "file", source: "/opt/market.json" },
    { scope: "user", marketplace: "relative", source: "./team/catalog.json" },
  ]);
});

test("skips invalid catalog declarations without printing their fields", () => {
  // arrange
  const extraKnownMarketplaces = {
    hub: { source: { source: "github", repo: "acme/hub", sparsePaths: [3] } },
    hosted: {
      source: {
        source: "url",
        url: "https://example.org/catalog.json",
        headers: { Authorization: ["secret"] },
      },
    },
    wrongHost: {
      source: {
        source: "url",
        url: "https://example.org/repo.git",
        headers: { Authorization: "secret" },
      },
    },
    mismatch: { source: { source: "settings", name: "other", plugins: [] } },
    invalid: { source: { source: "settings", name: "invalid", plugins: {} } },
    empty: { source: { source: "file", path: "" } },
  };

  // act
  const plan = buildClaudeImportPlan([
    { scope: "user", settings: { enabledPlugins: {}, extraKnownMarketplaces } },
  ]);

  // assert
  assert.deepStrictEqual(plan.scopes[0]?.marketplacesToEnsure, []);
  assert.deepStrictEqual(
    plan.diagnostics,
    Object.keys(extraKnownMarketplaces).map((marketplace) => ({
      scope: "user",
      marketplace,
      severity: "warning",
      code: "unmappable-marketplace-source",
      message: `Skipping Claude marketplace "${marketplace}" because its source is missing, invalid, or unsupported.`,
    })),
  );
});
