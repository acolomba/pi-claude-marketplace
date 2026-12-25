import assert from "node:assert/strict";
import { test } from "node:test";

import { allowsHttpHook } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/http-allowlist.ts";

for (const { name, url, patterns, allowed } of [
  {
    name: "keeps a port when the scheme is a wildcard",
    url: "https://local.test/",
    patterns: ["*://local.test:80/*"],
    allowed: false,
  },
  { name: "allows an omitted list", url: "http://local.test/", patterns: undefined, allowed: true },
  { name: "blocks an empty list", url: "http://local.test/", patterns: [], allowed: false },
  {
    name: "accepts a later pattern after removing default ports and host dots",
    url: "http://Local.Test.:80/ok",
    patterns: ["https://other/*", "HTTP://LOCAL.test.:80/ok"],
    allowed: true,
  },
  {
    name: "ignores the default https port in a pattern",
    url: "https://local.test/x",
    patterns: ["https://local.test:443/*"],
    allowed: true,
  },
  {
    name: "keeps a nondefault port",
    url: "https://local.test:8443/",
    patterns: ["https://local.test:443/"],
    allowed: false,
  },
  {
    name: "allows a wildcard across ports and path segments",
    url: "http://local.test:8000/one/two",
    patterns: ["http://LOCAL.test:*"],
    allowed: true,
  },
  {
    name: "allows a wildcard in a host",
    url: "https://sub.local.test/",
    patterns: ["https://*.LOCAL.test/*"],
    allowed: true,
  },
  {
    name: "allows a host wildcard to match a domain suffix in another host's path",
    url: "https://other.test/hooks.example.test/submit",
    patterns: ["https://*.example.test/*"],
    allowed: true,
  },
  {
    name: "rejects a literal host that appears only in the path",
    url: "https://other.test/hooks.example.test/submit",
    patterns: ["https://hooks.example.test/*"],
    allowed: false,
  },
  {
    name: "accepts ordered segments and a final suffix",
    url: "https://local.test/a/b/c/b/c",
    patterns: ["*/a*b*/c"],
    allowed: true,
  },
  {
    name: "rejects a missing middle segment",
    url: "https://local.test/a/b/c",
    patterns: ["*/wrong*/c"],
    allowed: false,
  },
  {
    name: "does not overlap literal segments",
    url: "https://local.test/abc",
    patterns: ["*/ab*bc"],
    allowed: false,
  },
  {
    name: "rejects a longer host",
    url: "https://local.test.other/",
    patterns: ["https://local.test/*"],
    allowed: false,
  },
  {
    name: "rejects a host in userinfo",
    url: "https://local.test:pw@other.test/",
    patterns: ["https://local.test:*"],
    allowed: false,
  },
  {
    name: "matches explicit userinfo",
    url: "https://User:pwd@local.test/",
    patterns: ["https://User:pwd@LOCAL.test/*"],
    allowed: true,
  },
  {
    name: "keeps the wildcard default with userinfo",
    url: "https://user@local.test/",
    patterns: undefined,
    allowed: true,
  },
  {
    name: "treats the path as case sensitive",
    url: "https://local.test/OK",
    patterns: ["https://local.test/ok*"],
    allowed: false,
  },
  {
    name: "resolves dot segments before matching",
    url: "https://local.test/ok/../no",
    patterns: ["https://local.test/ok*"],
    allowed: false,
  },
  {
    name: "keeps percent escapes literal",
    url: "https://local.test/ok",
    patterns: ["*/o%6B*"],
    allowed: false,
  },
  {
    name: "matches encoded spaces and literal escapes",
    url: "https://local.test/a%20o%6Bx",
    patterns: ["https://local.test/a o%6B*"],
    allowed: true,
  },
  {
    name: "requires an exact query",
    url: "https://local.test/a?q=2",
    patterns: ["*/a?q=1"],
    allowed: false,
  },
  {
    name: "rejects an extra query",
    url: "https://local.test/a?q=1",
    patterns: ["https://local.test/a"],
    allowed: false,
  },
  {
    name: "treats punctuation literally",
    url: "https://local.test/a.[ab]?q=+",
    patterns: ["*/a.[ab]?q=+"],
    allowed: true,
  },
  {
    name: "rejects a regex character class match",
    url: "https://local.test/axb",
    patterns: ["*/a.[ab]"],
    allowed: false,
  },
]) {
  test(name, () => {
    // arrange
    const target = new URL(url);

    // act
    const permitted = allowsHttpHook(target, patterns);

    // assert
    assert.strictEqual(permitted, allowed);
  });
}

test("rejects a missing segment after repeated wildcards on a long path", () => {
  // arrange
  const target = new URL(`https://local.test/${"a".repeat(50000)}`);
  const pattern = `${"**a".repeat(10000)}*z*`;

  // act
  const permitted = allowsHttpHook(target, [pattern]);

  // assert
  assert.strictEqual(permitted, false);
});
