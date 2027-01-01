/** @fileoverview Public marketplace labels for parsed sources. */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  marketplaceSource,
  typedAddress,
} from "../../../extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts";

import type { ParsedSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";

const raw = "private input";
const sources: readonly [ParsedSource, string][] = [
  [{ kind: "path", raw, logical: "/tmp/ada's tools" }, "/tmp/ada's tools"],
  [{ kind: "npm", raw, package: "@org/tools", version: "1.2.3" }, "npm:@org/tools@1.2.3"],
  [
    { kind: "github", raw, owner: "org", repo: "tools", ref: "release/v2" },
    "https://github.com/org/tools#release/v2",
  ],
  [
    { kind: "url", raw, url: "https://example.test/m?token=demo?private" },
    "https://example.test/m?token=***",
  ],
  [
    {
      kind: "hosted",
      raw,
      url: "https://a%40b:p%3A%40@example.test:8443/org's/catalog.json?a=x=y&b=&a=z?private",
    },
    "https://***@example.test:8443/org's/catalog.json?a=***&b=***&a=***",
  ],
  [
    { kind: "url", raw, url: "ssh://alice@example.test/tools", ref: "release/stable" },
    "ssh://***@example.test/tools#release/stable",
  ],
  [
    { kind: "url", raw, url: "git@example.test:org/tools", ref: "main" },
    "***@example.test:org/tools#main",
  ],
  [{ kind: "url", raw, url: "file:///tmp/a=b" }, "file:///tmp/a=b"],
  [{ kind: "git-subdir", raw, url: "org/tools", path: "pkg" }, "org/tools/pkg"],
  [
    {
      kind: "git-subdir",
      raw,
      url: "https://alice@example.test/m?key=x?y",
      ref: "ref=secret&token=s",
      path: "pkg",
    },
    "https://***@example.test/m?key=***#ref=***&token=***/pkg",
  ],
  [{ kind: "url", raw, url: "https://alice:secret@[bad/path" }, "[redacted source]"],
  [{ kind: "hosted", raw, url: "https:////alice:secret@example.test/m.json" }, "[redacted source]"],
  [{ kind: "url", raw, url: "bad address" }, "[redacted source]"],
  [{ kind: "hosted", raw, url: "https://example.test/m.json#token=secret" }, "[redacted source]"],
  [
    { kind: "url", raw, url: "https://example.test?token=a=b&&flag&token=x" },
    "https://example.test?token=***&&flag&token=***",
  ],
  [{ kind: "unknown", raw, reason: "private reason" }, "[redacted source]"],
];

for (const [index, [source, expected]] of sources.entries()) {
  test("shows " + expected + " for a " + source.kind + " source " + String(index), () => {
    // arrange
    const input = { ...source };

    // act
    const label = marketplaceSource(input);

    // assert
    assert.equal(label, expected);
    assert.deepStrictEqual(input, source);
  });
}

for (const [source, expected] of [
  [
    "https://example.test:8443/m?user=a@b&token=x#ref=y",
    "https://example.test:8443/m?user=***&token=***#ref=***",
  ],
  ["https://alice:demo@example.test/m", "https://***@example.test/m"],
  ["https://alice:demo/x@host/m", "https://***@host/m"],
  ["git@example.test:org/repo.git?token=x", "git@example.test:org/repo.git?token=***"],
  ["alice@example.test:org/repo.git", "***@example.test:org/repo.git"],
  ["https://alice:demo/x?y@host/m", "https://***@host/m"],
  ["https:///alice:demo@example.test/catalog.json", "[redacted source]"],
  ["https:////alice:demo@example.test/catalog.json", "[redacted source]"],
  ["/local/alice:demo@host", "/local/alice:demo@host"],
  ["../local?token=mine", "../local?token=mine"],
] as const) {
  test("masks a submitted source as " + expected, () => {
    // act
    const label = typedAddress(source);

    // assert
    assert.equal(label, expected);
  });
}
