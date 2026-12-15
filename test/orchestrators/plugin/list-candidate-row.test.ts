import assert from "node:assert/strict";
import test from "node:test";

import { availableRowMessage } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/list-candidate-row.ts";

import type { ManifestPluginEntry } from "../../../extensions/pi-claude-marketplace/domain/manifest-lookup.ts";
import type { PluginFact } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";

test("composes the complete available candidate projection", () => {
  // arrange
  const entry: ManifestPluginEntry = {
    name: "alpha",
    source: "./alpha",
    version: "1.0.0",
    description: "Alpha plugin.",
  };
  const fact: PluginFact = {
    kind: "resolved",
    state: "installable",
    unsupported: [],
    notes: [],
    version: "1.0.0",
  };

  // act
  const row = availableRowMessage(entry, fact, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: {
      status: "available",
      name: "alpha",
      version: "1.0.0",
      description: "Alpha plugin.",
    },
    bucket: "available",
  });
});

test("appends installs-disabled to an available row", () => {
  // arrange
  const entry: ManifestPluginEntry = { name: "alpha", source: "./alpha", defaultEnabled: false };
  const fact: PluginFact = { kind: "resolved", state: "installable", unsupported: [], notes: [] };

  // act
  const row = availableRowMessage(entry, fact, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: { status: "available", name: "alpha", reasons: ["installs disabled"] },
    bucket: "available",
  });
});

test("appends installs-disabled to a partially available row", () => {
  // arrange
  const entry: ManifestPluginEntry = { name: "alpha", source: "./alpha", defaultEnabled: false };
  const fact: PluginFact = {
    kind: "resolved",
    state: "partially-available",
    unsupported: ["lspServers"],
    notes: ["contains lspServers"],
  };

  // act
  const row = availableRowMessage(entry, fact, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: {
      status: "partially-available",
      name: "alpha",
      reasons: ["lsp", "installs disabled"],
    },
    bucket: "partially-available",
  });
});

test("keeps a user-enabled partial row free of the author default", () => {
  // arrange
  const entry: ManifestPluginEntry = { name: "alpha", source: "./alpha", defaultEnabled: false };
  const fact: PluginFact = {
    kind: "resolved",
    state: "partially-available",
    unsupported: ["lspServers"],
    notes: ["contains lspServers"],
  };

  // act
  const row = availableRowMessage(entry, fact, true);

  // assert
  assert.deepStrictEqual(row, {
    message: {
      status: "partially-available",
      name: "alpha",
      reasons: ["lsp"],
    },
    bucket: "partially-available",
  });
});

test("flags binaries as an unsupported component", () => {
  // arrange
  const entry: ManifestPluginEntry = { name: "alpha", source: "./alpha" };
  const fact: PluginFact = {
    kind: "resolved",
    state: "partially-available",
    unsupported: ["binaries"],
    notes: ["contains binaries"],
  };

  // act
  const row = availableRowMessage(entry, fact, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: { status: "partially-available", name: "alpha", reasons: ["unsupported component"] },
    bucket: "partially-available",
  });
});

test("composes structural unavailability without an installs-disabled claim", () => {
  // arrange
  const entry: ManifestPluginEntry = {
    name: "missing",
    source: "./missing",
    defaultEnabled: false,
  };
  const fact: PluginFact = {
    kind: "resolved",
    state: "unavailable",
    unsupported: [],
    notes: ["source dir does not exist: /marketplace/missing"],
  };

  // act
  const row = availableRowMessage(entry, fact, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: {
      status: "unavailable",
      name: "missing",
      reasons: ["source missing"],
    },
    bucket: "unavailable",
  });
});

test("VER-02: an available row shows the fact's version over the entry's", () => {
  // arrange
  const entry: ManifestPluginEntry = { name: "alpha", source: "./alpha", version: "1.0.0" };
  const fact: PluginFact = {
    kind: "resolved",
    state: "installable",
    unsupported: [],
    notes: [],
    version: "2.0.0",
  };

  // act
  const row = availableRowMessage(entry, fact, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: { status: "available", name: "alpha", version: "2.0.0" },
    bucket: "available",
  });
});

test("VER-02: a partially available row shows the fact's version over the entry's", () => {
  // arrange
  const entry: ManifestPluginEntry = { name: "alpha", source: "./alpha", version: "1.0.0" };
  const fact: PluginFact = {
    kind: "resolved",
    state: "partially-available",
    unsupported: ["lspServers"],
    notes: ["contains lspServers"],
    version: "2.0.0",
  };

  // act
  const row = availableRowMessage(entry, fact, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: { status: "partially-available", name: "alpha", version: "2.0.0", reasons: ["lsp"] },
    bucket: "partially-available",
  });
});

test("VER-02: a row whose fact has no version shows the entry's", () => {
  // arrange
  const entry: ManifestPluginEntry = { name: "alpha", source: "./alpha", version: "1.0.0" };
  const fact: PluginFact = { kind: "resolved", state: "installable", unsupported: [], notes: [] };

  // act
  const row = availableRowMessage(entry, fact, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: { status: "available", name: "alpha", version: "1.0.0" },
    bucket: "available",
  });
});

test("VER-02: an unavailable row keeps the entry version", () => {
  // arrange
  const entry: ManifestPluginEntry = { name: "ghost", source: "./ghost", version: "1.0.0" };
  const fact: PluginFact = {
    kind: "resolved",
    state: "unavailable",
    unsupported: [],
    notes: ["source dir does not exist: /marketplace/ghost"],
  };

  // act
  const row = availableRowMessage(entry, fact, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: {
      status: "unavailable",
      name: "ghost",
      version: "1.0.0",
      reasons: ["source missing"],
    },
    bucket: "unavailable",
  });
});

test("shows the reason of a failed read without an installs-disabled claim", () => {
  // arrange
  const entry: ManifestPluginEntry = {
    name: "bad/name",
    source: "./bad",
    version: "1.0.0",
    defaultEnabled: false,
  };

  // act
  const row = availableRowMessage(entry, { kind: "failed", reason: "unreadable" }, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: {
      status: "unavailable",
      name: "bad/name",
      version: "1.0.0",
      reasons: ["unreadable"],
    },
    bucket: "unavailable",
  });
});

test("appends installs-disabled to the row of a plugin that is not downloaded", () => {
  // arrange
  const entry: ManifestPluginEntry = {
    name: "url-plugin",
    source: "https://example.com/url-plugin.git",
    version: "1.0.0",
    defaultEnabled: false,
  };

  // act
  const row = availableRowMessage(entry, { kind: "cold" }, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: {
      status: "remote",
      name: "url-plugin",
      version: "1.0.0",
      reasons: ["installs disabled"],
    },
    bucket: "remote",
  });
});

test("composes a bare remote row for a plugin that is not downloaded", () => {
  // arrange
  const entry: ManifestPluginEntry = {
    name: "github-plugin",
    source: { source: "github", repo: "owner/repo" },
  };

  // act
  const row = availableRowMessage(entry, { kind: "cold" }, undefined);

  // assert
  assert.deepStrictEqual(row, {
    message: { status: "remote", name: "github-plugin" },
    bucket: "remote",
  });
});
